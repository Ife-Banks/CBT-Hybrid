import { Body, Controller, Get, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ConsoleAuditService } from '../audit/console-audit.service';
import { ConsoleAuthGuard, consoleActor, type ConsoleRequest } from '../console/console-auth.guard';
import { BackupService } from './backup.service';
import { parseRestore } from './dto/backup.dto';

/**
 * Backups and restores (API spec section 17.4, CBT-04 section 6.6). Lives under
 * the console prefix and, like the rest of the console API, needs a console
 * session.
 */
@ApiTags('console')
@Controller('api/v1/console')
@UseGuards(ConsoleAuthGuard)
export class BackupController {
  constructor(
    private readonly backups: BackupService,
    private readonly audit: ConsoleAuditService,
  ) {}

  @Get('backups')
  @ApiOperation({ summary: 'Local and second-location backups with size and checksum' })
  status() {
    return this.backups.getStatus();
  }

  @Post('backup/now')
  @HttpCode(200)
  @ApiOperation({ summary: 'Take a backup now' })
  async create(@Req() request: ConsoleRequest) {
    const entry = await this.backups.createBackup('manual');
    await this.audit.record('backup.created', consoleActor(request), {
      name: entry.name,
      bytes: entry.bytes,
      sha256: entry.sha256,
      trigger: 'manual',
    });
    return entry;
  }

  @Get('restore')
  @ApiOperation({ summary: 'Restorable backups, what blocks a restore and the last result' })
  restoreStatus() {
    return this.backups.getRestoreStatus();
  }

  @Post('restore')
  @HttpCode(202)
  @ApiOperation({ summary: 'Restore a backup; refused while a sitting is open' })
  async restore(@Body() body: unknown, @Req() request: ConsoleRequest) {
    const result = await this.backups.restore(parseRestore(body).backup);
    await this.audit.record('restore.started', consoleActor(request), {
      source: result.source,
    });
    return result;
  }
}
