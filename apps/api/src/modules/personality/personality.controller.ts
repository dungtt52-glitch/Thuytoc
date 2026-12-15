import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';

@Controller('personalities')
export class PersonalityController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list() {
    const [personalities, hiddenTraits] = await Promise.all([
      this.prisma.personality.findMany({ orderBy: { personalityId: 'asc' } }),
      this.prisma.personalityTrait.findMany({ orderBy: { traitId: 'asc' } }),
    ]);
    return { personalities, hiddenTraits };
  }
}
