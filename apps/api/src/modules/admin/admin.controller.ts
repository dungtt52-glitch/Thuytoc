import { Controller, Get, UseGuards } from '@nestjs/common';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../../common/auth.guard';
import { AdminService } from './admin.service';

@Controller('admin')
@UseGuards(JwtAuthGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('economy-metrics')
  async getEconomyMetrics(@CurrentUser() user: AuthUserPayload) {
    await this.adminService.assertAdmin(user.sub);
    return this.adminService.getEconomyDashboard();
  }
}
