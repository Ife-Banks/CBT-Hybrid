import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Put,
  Req,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { createReadStream } from 'node:fs';
import type { HttpResponse } from '../../common/http/http-types';
import type { SchoolServerRecord } from './domain/types';
import { SyncActivationService, type ActivateBody } from './sync-activation.service';
import { SyncBackupService } from './sync-backup.service';
import { SyncHeartbeatService, type HeartbeatBody } from './sync-heartbeat.service';
import { SyncSignatureGuard, type SignedHttpRequest } from './sync-signature.guard';

/**
 * Device lifecycle routes of the Sync API (API spec 13.3, 13.8, 13.9). Every
 * call except `activate` is signed by the school server and authenticated by
 * {@link SyncSignatureGuard}. These are mounted alongside the delta/intake
 * routes in {@link SyncController}.
 */
@Controller('sync/v1')
export class SyncDeviceController {
  constructor(
    private readonly activation: SyncActivationService,
    private readonly heartbeat: SyncHeartbeatService,
    private readonly backups: SyncBackupService,
  ) {}

  /** POST /sync/v1/activate - exchange an activation code for a device identity. */
  @Post('activate')
  @HttpCode(HttpStatus.OK)
  async activate(@Body() body: ActivateBody) {
    return this.activation.activate(body);
  }

  /** POST /sync/v1/heartbeat - record status, answer with time, update and flags. */
  @Post('heartbeat')
  @UseGuards(SyncSignatureGuard)
  @HttpCode(HttpStatus.OK)
  async recordHeartbeat(@Req() request: SignedHttpRequest, @Body() body: HeartbeatBody) {
    return this.heartbeat.record(deviceOf(request), body);
  }

  /** PUT /sync/v1/backups/:name - upload a database backup (API spec 13.9). */
  @Put('backups/:name')
  @UseGuards(SyncSignatureGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async uploadBackup(
    @Req() request: SignedHttpRequest,
    @Param('name') name: string,
    @Headers('x-backup-sha256') declaredSha256?: string,
  ): Promise<void> {
    const bytes = rawBody(request);
    await this.backups.store(deviceOf(request), name, bytes, declaredSha256);
  }

  /** GET /sync/v1/backups/latest - download the newest backup (API spec 13.9). */
  @Get('backups/latest')
  @UseGuards(SyncSignatureGuard)
  async downloadLatestBackup(
    @Req() request: SignedHttpRequest,
    @Res({ passthrough: true }) response: HttpResponse,
  ): Promise<StreamableFile> {
    const stored = await this.backups.latest(deviceOf(request).id);
    if (!stored) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        detail: 'This server has not uploaded a backup yet',
      });
    }
    response.setHeader('Content-Type', 'application/octet-stream');
    response.setHeader('Content-Length', String(stored.sizeBytes));
    response.setHeader('X-Backup-Sha256', stored.sha256);
    response.setHeader('Content-Disposition', `attachment; filename="${stored.name}"`);
    return new StreamableFile(createReadStream(stored.path));
  }
}

/** The guard attaches the device; a route only runs once it has. */
function deviceOf(request: SignedHttpRequest): SchoolServerRecord {
  if (!request.device) throw new Error('SyncSignatureGuard did not attach a device');
  return request.device;
}

/** Exact bytes on the wire: the raw-body capture, or the raw parser's Buffer. */
function rawBody(request: SignedHttpRequest & { body?: unknown }): Buffer {
  if (request.rawBody) return request.rawBody;
  if (Buffer.isBuffer(request.body)) return request.body;
  if (typeof request.body === 'string') return Buffer.from(request.body);
  return Buffer.alloc(0);
}
