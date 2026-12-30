import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import { claimAdminInvitationSchema } from './platform.dto';
import { AdminInvitationClaimService } from './admin-invitation-claim.service';

@Controller('invitations/admin')
export class AdminInvitationController {
  constructor(private readonly claims: AdminInvitationClaimService) {}

  @Public()
  @Post('claim')
  @HttpCode(HttpStatus.OK)
  claim(@Body() body: unknown) {
    return this.claims.claim(claimAdminInvitationSchema.parse(body));
  }
}
