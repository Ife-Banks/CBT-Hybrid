import { Controller, Get, Param } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import { schoolCodeLookupSchema } from './platform.dto';
import { PlatformService } from './platform.service';

/** Minimal public school-code lookup used before a tenant's first sign-in. */
@Controller('platform/data-plane')
export class DataPlaneDirectoryController {
  constructor(private readonly platform: PlatformService) {}

  @Public()
  @Get(':schoolCode')
  resolve(@Param('schoolCode') schoolCode: string) {
    return this.platform.resolveSchoolDataPlane(schoolCodeLookupSchema.parse(schoolCode));
  }
}
