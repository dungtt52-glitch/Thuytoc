import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { RedisLockService } from './redis-lock.service';

@Global()
@Module({
  providers: [PrismaService, RedisLockService],
  exports: [PrismaService, RedisLockService],
})
export class CommonModule {}
