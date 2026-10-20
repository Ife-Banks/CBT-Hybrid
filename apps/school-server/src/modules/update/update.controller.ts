import { Controller, Get, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ConsoleAuditService } from '../audit/console-audit.service';
import { ConsoleAuthGuard, consoleActor, type ConsoleRequest } from '../console/console-auth.guard';
import { UpdateService } from './update.service';

/**
 * In-app updates (API spec section 17.5). Lives under the console prefix and,
 * like the rest of the console API, needs a console session.
 */
@ApiTags('console')
@Controller('api/v1/console/updates')
@UseGuards(ConsoleAuthGuard)
export class UpdateController {
  constructor(
    private readonly updates: UpdateService,
    private readonly audit: ConsoleAuditService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Current version, the offered release and what blocks applying it' })
  status() {
    return this.updates.getStatus();
  }

  @Post('check')
  @HttpCode(200)
  @ApiOperation({ summary: 'Ask the cloud whether a newer release is available' })
  async check(@Req() request: ConsoleRequest) {
    const status = await this.updates.checkForUpdate();
    await this.audit.record('update.checked', consoleActor(request), {
      offered: status.offer?.version ?? null,
      error: status.check_error,
    });
    return status;
  }

  @Post('download')
  @HttpCode(200)
  @ApiOperation({ summary: 'Download the offered release and verify its SHA-256' })
  async download(@Req() request: ConsoleRequest) {
    const status = await this.updates.downloadUpdate();
    await this.audit.record('update.downloaded', consoleActor(request), {
      version: status.staged?.version ?? null,
      sha256: status.staged?.sha256 ?? null,
    });
    return status;
  }

  @Post('apply')
  @HttpCode(202)
  @ApiOperation({ summary: 'Install the staged release; refused while a sitting is open' })
  async apply(@Req() request: ConsoleRequest) {
    const result = await this.updates.applyUpdate();
    await this.audit.record('update.apply_requested', consoleActor(request), {
      version: result.version,
    });
    return result;
  }
}
