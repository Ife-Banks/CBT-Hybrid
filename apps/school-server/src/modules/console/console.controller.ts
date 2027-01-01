import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { problem } from '../../common/http/problem';
import { ConsoleAuditService } from '../audit/console-audit.service';
import { ConsoleAuthGuard, consoleTokenFrom, type ConsoleRequest } from './console-auth.guard';
import { ConsoleService } from './console.service';
import { parseActionReason, parseExtraTime, parseLogin, parseOpenSitting, parsePinChange, parsePinReset, parseResetSession } from './dto/console.dto';

/**
 * Invigilator Console API (API spec section 17).
 * Base path: /api/v1/console
 *
 * Everything except sign-in and offline PIN recovery needs the bearer token
 * from `POST /login`. The guard also annotates the request with the console
 * label, which every action writes to the audit log.
 */
@ApiTags('console')
@Controller('api/v1/console')
@UseGuards(ConsoleAuthGuard)
export class ConsoleController {
  constructor(
    private readonly consoleService: ConsoleService,
    private readonly audit: ConsoleAuditService,
  ) {}

  /** `POST /login` - PIN sign-in for invigilators. */
  @Public()
  @Post('login')
  async login(@Body() body: unknown, @Req() request: ConsoleRequest) {
    const dto = parseLogin(body);
    return this.consoleService.login(dto.pin, dto.label, request.ip ?? null);
  }

  /** `POST /logout` - sign this token out before leaving the console. */
  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: 'Sign the current console token out' })
  async logout(@Req() request: ConsoleRequest) {
    return this.consoleService.logout(consoleTokenFrom(request.headers));
  }

  /** `POST /pin/change` - change the console PIN. */
  @Post('pin/change')
  async changePin(@Body() body: unknown, @Req() request: ConsoleRequest) {
    const dto = parsePinChange(body);
    return this.consoleService.changePin(
      dto.old_pin,
      dto.new_pin,
      request.console?.label ?? 'console',
    );
  }

  /**
   * `POST /pin/reset` - reset the console PIN with a reset code. Public on
   * purpose: it is the way back in when the PIN has been forgotten, and the
   * cloud-issued code is the proof of authority.
   */
  @Public()
  @Post('pin/reset')
  async resetPin(@Body() body: unknown, @Req() request: ConsoleRequest) {
    const dto = parsePinReset(body);
    return this.consoleService.resetPin(
      dto.reset_code,
      dto.new_pin,
      request.console?.label ?? 'console',
    );
  }

  /** `GET /overview` - readiness and active session counts. */
  @Get('overview')
  async overview() {
    return this.consoleService.getOverview();
  }

  /** `GET /sittings` - local schedule and current status. */
  @Get('sittings')
  async sittings(@Query('limit') limit?: string) {
    const parsed = limit ? Number(limit) : 100;
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 200) {
      throw problem('BAD_REQUEST', 'limit must be a whole number between 1 and 200');
    }
    return this.consoleService.listSittings(parsed);
  }

  /** `GET /audit` - newest-first local audit trail. */
  @Get('audit')
  @ApiOperation({ summary: 'Recent console, sitting, backup and update actions' })
  async auditLog(@Query('limit') limit?: string, @Query('cursor') cursor?: string) {
    return this.audit.list(parseLimit(limit), parseCursor(cursor));
  }

  /** `GET /sittings/:id` - one sitting with its readiness checks. */
  @Get('sittings/:id')
  async getSitting(@Param('id') id: string) {
    return this.consoleService.getSitting(id);
  }

  /** `GET /sittings/:id/sessions` - live progress rows for the invigilator. */
  @Get('sittings/:id/sessions')
  async sittingSessions(@Param('id') id: string, @Query('limit') limit?: string) {
    const parsed = limit ? Number(limit) : 200;
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 500) {
      throw problem('BAD_REQUEST', 'limit must be a whole number between 1 and 500');
    }
    return this.consoleService.listSittingSessions(id, parsed);
  }

  /** `POST /sittings/:id/open` - open a sitting. */
  @Post('sittings/:id/open')
  async openSitting(@Param('id') id: string, @Body() body: unknown, @Req() request: ConsoleRequest) {
    const dto = parseOpenSitting(body);
    return this.consoleService.openSitting(id, request.console?.label ?? 'console', dto.override_reason);
  }

  /** `POST /sittings/:id/close` - close a sitting. */
  @Post('sittings/:id/close')
  async closeSitting(@Param('id') id: string, @Req() request: ConsoleRequest) {
    return this.consoleService.closeSitting(id, request.console?.label ?? 'console');
  }

  /** `POST /sittings/:id/extra-time` - add time to the whole open room. */
  @Post('sittings/:id/extra-time')
  async sittingExtraTime(@Param('id') id: string, @Body() body: unknown, @Req() request: ConsoleRequest) {
    const dto = parseExtraTime(body);
    return this.consoleService.addSittingExtraTime(id, dto.minutes, dto.reason, request.console?.label ?? 'console');
  }

  /** `POST /sessions/:id/extra-time` - add time to one live session. */
  @Post('sessions/:id/extra-time')
  async sessionExtraTime(@Param('id') id: string, @Body() body: unknown, @Req() request: ConsoleRequest) {
    const dto = parseExtraTime(body);
    return this.consoleService.addSessionExtraTime(id, dto.minutes, dto.reason, request.console?.label ?? 'console');
  }

  /** `POST /sessions/:id/release-seat` - let a student continue on another PC. */
  @Post('sessions/:id/release-seat')
  async releaseSeat(@Param('id') id: string, @Body() body: unknown, @Req() request: ConsoleRequest) {
    const dto = parseActionReason(body);
    return this.consoleService.releaseSessionSeat(id, dto.reason, request.console?.label ?? 'console');
  }

  /** `POST /sessions/:id/reset` - close the current run and allow another start. */
  @Post('sessions/:id/reset')
  async resetSession(@Param('id') id: string, @Body() body: unknown, @Req() request: ConsoleRequest) {
    const dto = parseResetSession(body);
    return this.consoleService.resetSession(id, dto.keep_answers, dto.reason, request.console?.label ?? 'console');
  }
}

/** `limit` defaults to 200 and is capped at 500 (API spec 17.4). */
function parseLimit(value: string | undefined): number {
  if (value === undefined || value.length === 0) return 200;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 500) {
    throw problem('BAD_REQUEST', 'limit must be a whole number between 1 and 500');
  }
  return parsed;
}

/** `cursor` is the id of the last row on the previous page. */
function parseCursor(value: string | undefined): number | null {
  if (value === undefined || value.length === 0) return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw problem('BAD_REQUEST', 'cursor must be a positive whole number');
  }
  return parsed;
}
