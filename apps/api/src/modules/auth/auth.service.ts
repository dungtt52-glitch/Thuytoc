import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import {
  FishGender,
  LifeStage,
  PersonalityId,
  Rarity,
} from '@thuytoc/shared-types';
import {
  getSpeciesById,
  PERSONALITY_MAP,
} from '@thuytoc/game-data';
import { computeFishPairCompatibility } from '@thuytoc/game-core';
import { PrismaService } from '../../common/prisma.service';
import {
  AuthUserPayload,
  getAccessSecret,
  getRefreshSecret,
} from '../../common/auth.guard';
import { LoginDto, RegisterDto } from './auth.dto';

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hashHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function sha256(val: string): string {
  return crypto.createHash('sha256').update(val).digest('hex');
}

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const username = dto.username.trim();

    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [{ email }, { username: { equals: username, mode: 'insensitive' } }],
      },
    });
    if (existing) {
      throw new ConflictException({
        code: 'ACCOUNT_ALREADY_EXISTS',
        message: 'Email hoặc tên tài khoản đã được sử dụng.',
      });
    }

    const passwordHash = hashPassword(dto.password);

    // Atomic Onboarding Transaction: Tạo tài khoản + Ví + Hồ 40L + Kho 5 thức ăn + 3 cá Việt khởi đầu!
    const createdUser = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          username,
          passwordHash,
          role: 'PLAYER',
        },
      });

      await tx.playerProfile.create({
        data: {
          userId: user.id,
          displayName: username,
          title: 'Nghệ nhân Tân thủ',
        },
      });

      await tx.playerWallet.create({
        data: {
          userId: user.id,
          gold: BigInt(1250),
          jade: BigInt(1600),
          gachaTickets: 12,
          prestigePoints: 0,
          ecologyPoints: 84,
        },
      });

      await tx.currencyTransaction.createMany({
        data: [
          {
            userId: user.id,
            currencyType: 'GOLD',
            amountDelta: BigInt(1250),
            balanceAfter: BigInt(1250),
            reasonCode: 'STARTER_GRANT',
            idempotencyKey: `starter:gold:${user.id}`,
          },
          {
            userId: user.id,
            currencyType: 'ECOLOGY',
            amountDelta: BigInt(84),
            balanceAfter: BigInt(84),
            reasonCode: 'STARTER_GRANT',
            idempotencyKey: `starter:eco:${user.id}`,
          },
        ],
      });

      // Starter food inventory (đủ cả 5 nhóm thức ăn để trải nghiệm ngay đánh đổi dinh dưỡng)
      const starterFoods: Array<[string, number]> = [
        ['food_basic_pellet', 18],
        ['food_protein_bloodworm', 9],
        ['food_pigment_spirulina', 7],
        ['food_recovery_catappa', 6],
        ['food_special_lotus', 3],
      ];
      await tx.inventory.createMany({
        data: starterFoods.map(([code, quantity]) => ({
          userId: user.id,
          itemType: 'FOOD',
          itemCode: code,
          quantity,
        })),
      });

      // Starter 40L Aquarium: Hồ Gốm Chu Đậu
      const aquarium = await tx.aquarium.create({
        data: {
          ownerId: user.id,
          name: 'Hồ Gốm Chu Đậu',
          capacityLiters: 40,
          themeCode: 'GOM_CHU_DAU',
          isPublic: true,
        },
      });

      await tx.aquariumEnvironment.create({
        data: {
          aquariumId: aquarium.id,
          temperatureC: 26.0,
          waterQuality: 92.0,
          cleanliness: 89.0,
          filterTier: 1,
          filterDurability: 95.0,
          ecologyScore: 91.0,
          plantsJson: [
            { code: 'plant_rong_duoi_cho', vnName: 'Rong đuôi chó', x: 0.16, biofilterPower: 8, hidingSpots: 2 },
            { code: 'plant_thuy_cuc', vnName: 'Thủy cúc', x: 0.82, biofilterPower: 6, hidingSpots: 2 },
          ],
          decorJson: [
            { code: 'decor_lua_tram', vnName: 'Lũa tràm', x: 0.28, y: 0.86 },
            { code: 'decor_chum_gom_chu_dau', vnName: 'Chum gốm Chu Đậu', x: 0.67, y: 0.88 },
          ],
        },
      });

      // Default offline auto-feed schedules
      await tx.feedingSchedule.createMany({
        data: [
          { aquariumId: aquarium.id, foodId: 'food_basic_pellet', hourLocal: 8, minuteLocal: 0, quantity: 1, isEnabled: true },
          { aquariumId: aquarium.id, foodId: 'food_pigment_spirulina', hourLocal: 19, minuteLocal: 30, quantity: 1, isEnabled: true },
        ],
      });

      // 3 Starter Vietnamese Fish (3 tầng nước & 3 giải phẫu khác hẳn nhau!)
      const starters = [
        {
          speciesId: 'vn_lia_thia',
          nickname: 'Lam Ngọc',
          rarity: Rarity.R,
          gender: FishGender.MALE,
          primary: PersonalityId.PROUD,
          secondary: PersonalityId.CURIOUS,
          hiddenTraitId: 'ht_show_spirit',
          variantCode: 'lia_thia_ngoc_lam',
          health: 94,
          hunger: 82,
          mood: 91,
          bond: 120,
        },
        {
          speciesId: 'vn_ca_vang',
          nickname: 'Hồng Phúc',
          rarity: Rarity.N,
          gender: FishGender.FEMALE,
          primary: PersonalityId.FRIENDLY,
          secondary: PersonalityId.ENERGETIC,
          hiddenTraitId: 'ht_pack_leader',
          variantCode: 'ca_vang_hoang_kim',
          health: 96,
          hunger: 76,
          mood: 95,
          bond: 140,
        },
        {
          speciesId: 'vn_ca_tre',
          nickname: 'Kim Râu',
          rarity: Rarity.N,
          gender: FishGender.MALE,
          primary: PersonalityId.SHY,
          secondary: PersonalityId.RESILIENT,
          hiddenTraitId: 'ht_unyielding',
          variantCode: 'ca_tre_vang_dong',
          health: 98,
          hunger: 68,
          mood: 82,
          bond: 90,
        },
      ];

      const createdFish: Array<{ fishId: string; speciesId: string; primary: PersonalityId }> = [];

      for (const s of starters) {
        const sp = getSpeciesById(s.speciesId);
        const pCfg = PERSONALITY_MAP[s.primary];
        const variant = sp.variants.find((v) => v.code === s.variantCode) ?? sp.variants[0];

        const fish = await tx.fishInstance.create({
          data: {
            speciesId: s.speciesId,
            ownerId: user.id,
            breederId: null,
            nickname: s.nickname,
            rarity: s.rarity,
            level: 1,
            xp: 0,
            ageHours: 76,
            lifeStage: LifeStage.ADULT,
            gender: s.gender,
            health: s.health,
            hunger: s.hunger,
            mood: s.mood,
            condition: 90,
            bond: s.bond,
            colorVibrancy: 60,
            isSoulbound: true, // Cá tân thủ không bán chống farm clone
            lockState: 'FREE',
            generation: 0,
          },
        });

        const rarityMult = s.rarity === Rarity.R ? 1.07 : 1.0;
        await tx.fishStats.create({
          data: {
            fishId: fish.fishId,
            hp: Math.round(sp.baseStats.hp * rarityMult),
            atk: Math.round(sp.baseStats.atk * rarityMult),
            def: Math.round(sp.baseStats.def * rarityMult),
            spd: Math.round(sp.baseStats.spd * rarityMult),
            crit: sp.baseStats.crit,
            res: sp.baseStats.res,
            battleStamina: 100,
            skillLevel: 1,
            exhibitionScore: Math.round(120 * rarityMult),
            powerRating: Math.round((sp.baseStats.hp * 0.4 + sp.baseStats.atk * 3 + sp.baseStats.def * 2 + sp.baseStats.spd * 2) * rarityMult),
          },
        });

        await tx.fishGenetics.create({
          data: {
            fishId: fish.fishId,
            variantCode: variant.code,
            colorGene: { dominant: variant.vnName, recessive: sp.variants[1]?.vnName ?? variant.vnName, grade: s.rarity === Rarity.R ? 'A' : 'B', mutation: null },
            patternGene: { dominant: 'Bản địa thuần', recessive: 'Ánh ngọc', grade: 'B', mutation: null },
            finGene: { dominant: variant.finMorph, recessive: sp.variants[1]?.finMorph ?? variant.finMorph, grade: s.rarity === Rarity.R ? 'S' : 'B', mutation: null },
            sizeGene: { dominant: '1.04x', recessive: '1.00x', grade: 'A', mutation: null },
            vitalGene: { dominant: 'Khỏe mạnh', recessive: 'Ổn định', grade: 'A', mutation: null },
            combatGene: { dominant: 'Cân bằng', recessive: 'Bền bỉ', grade: s.rarity === Rarity.R ? 'A' : 'B', mutation: null },
            skillGene: { dominant: sp.activeSkill.vnName, recessive: sp.passiveSkill.vnName, grade: 'B', mutation: null },
            personalityGene: { dominant: s.primary, recessive: s.secondary, grade: 'A', mutation: null },
          },
        });

        await tx.fishPersonality.create({
          data: {
            fishId: fish.fishId,
            primaryPersonalityId: s.primary,
            secondaryPersonalityId: s.secondary,
            hiddenTraitId: s.hiddenTraitId,
            hiddenTraitUnlocked: false,
            unlockProgressJson: { interactions: 0 },
            vitalityAxis: pCfg.baseVitality,
            socialAxis: pCfg.baseSocial,
            temperamentLabel: s.primary === PersonalityId.PROUD ? 'Tự tin sáng nước' : s.primary === PersonalityId.FRIENDLY ? 'Hòa hợp ấm áp' : 'Cảnh giác nhẹ',
          },
        });

        await tx.personalityGenetics.create({
          data: {
            fishId: fish.fishId,
            dominantAllele: s.primary,
            recessiveAllele: s.secondary,
            hiddenPotentialRate: s.rarity === Rarity.R ? 0.2 : 0.18,
          },
        });

        await tx.aquariumFish.create({
          data: {
            aquariumId: aquarium.id,
            fishId: fish.fishId,
          },
        });

        await tx.fishGrowthLog.create({
          data: {
            fishId: fish.fishId,
            eventType: 'JOINED_AQUARIUM',
            message: `${s.nickname} (${sp.vnName}) đã gia nhập Hồ Gốm Chu Đậu.`,
          },
        });

        await tx.fishAuditLog.create({
          data: {
            fishId: fish.fishId,
            action: 'STARTER_MINT',
            fromOwnerId: null,
            toOwnerId: user.id,
            metaJson: { speciesId: s.speciesId, rarity: s.rarity },
          },
        });

        createdFish.push({ fishId: fish.fishId, speciesId: s.speciesId, primary: s.primary });
      }

      // Initial inter-fish relationships (strict fishAId < fishBId ordering)
      for (let i = 0; i < createdFish.length; i++) {
        for (let j = i + 1; j < createdFish.length; j++) {
          const [a, b] = createdFish[i].fishId < createdFish[j].fishId
            ? [createdFish[i], createdFish[j]]
            : [createdFish[j], createdFish[i]];
          const compat = computeFishPairCompatibility({
            speciesA: a.speciesId,
            personalityA: a.primary,
            speciesB: b.speciesId,
            personalityB: b.primary,
            hidingSpots: 4,
            densityRatio: 0.75,
          });
          await tx.fishRelationship.create({
            data: {
              aquariumId: aquarium.id,
              fishAId: a.fishId,
              fishBId: b.fishId,
              affinityScore: compat.affinityScore,
              status: compat.status,
            },
          });
        }
      }

      return user;
    });

    return this.issueTokens(createdUser);
  }

  async login(dto: LoginDto) {
    const id = dto.identifier.trim();
    const user = await this.prisma.user.findFirst({
      where: {
        deletedAt: null,
        OR: [
          { email: id.toLowerCase() },
          { username: { equals: id, mode: 'insensitive' } },
        ],
      },
    });
    if (!user || !verifyPassword(dto.password, user.passwordHash)) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Sai tên tài khoản/email hoặc mật khẩu.',
      });
    }
    return this.issueTokens(user);
  }

  async refresh(refreshToken: string) {
    if (!refreshToken) {
      throw new UnauthorizedException({
        code: 'REFRESH_TOKEN_MISSING',
        message: 'Không tìm thấy phiên làm mới.',
      });
    }
    let payload: AuthUserPayload;
    try {
      payload = jwt.verify(refreshToken, getRefreshSecret()) as AuthUserPayload;
    } catch {
      throw new UnauthorizedException({
        code: 'REFRESH_TOKEN_INVALID',
        message: 'Phiên làm mới đã hết hạn, vui lòng đăng nhập lại.',
      });
    }

    const tokenHash = sha256(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new UnauthorizedException({
        code: 'REFRESH_TOKEN_REVOKED',
        message: 'Phiên đăng nhập đã bị thu hồi.',
      });
    }

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || user.deletedAt) {
      throw new UnauthorizedException({ code: 'USER_NOT_FOUND', message: 'Tài khoản không tồn tại.' });
    }

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    return this.issueTokens(user);
  }

  async logout(refreshToken?: string) {
    if (refreshToken) {
      const tokenHash = sha256(refreshToken);
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return { loggedOut: true };
  }

  private async issueTokens(user: { id: string; username: string; email: string; role: string }) {
    const payload: AuthUserPayload = {
      sub: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
    };

    const accessToken = jwt.sign(payload, getAccessSecret(), {
      expiresIn: (process.env.JWT_ACCESS_EXPIRES_IN || '15m') as jwt.SignOptions['expiresIn'],
      jwtid: crypto.randomUUID(),
    });
    const refreshDays = Number(process.env.JWT_REFRESH_EXPIRES_DAYS || 7);
    const refreshToken = jwt.sign(payload, getRefreshSecret(), {
      expiresIn: `${refreshDays}d`,
      jwtid: crypto.randomUUID(),
    });

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256(refreshToken),
        expiresAt: new Date(Date.now() + refreshDays * 86400 * 1000),
      },
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
    };
  }
}
