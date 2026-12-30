import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import { claimSchoolEndpointSchema } from './platform.dto';
import { PlatformService } from './platform.service';

/** One-use callback used by a school-managed data plane to claim its API address. */
@Controller('platform/data-plane')
export class DataPlaneClaimController {
  constructor(private readonly platform: PlatformService) {}

  @Public()
  @Post('claim')
  @HttpCode(HttpStatus.OK)
  claim(@Body() body: unknown) {
    return this.platform.claimSchoolEndpoint(claimSchoolEndpointSchema.parse(body));
  }
}
