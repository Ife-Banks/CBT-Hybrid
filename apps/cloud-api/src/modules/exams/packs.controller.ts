import {
  ForbiddenException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import type { PackVerificationResult } from '@cbt/exam-core';
import { AuthGuard } from '../auth/guards/auth.guard';
import { AbilitiesGuard } from '../auth/guards/abilities.guard';
import { CurrentAuth } from '../auth/decorators/current-auth.decorator';
import { CheckAbilities } from '../auth/decorators/check-abilities.decorator';
import type { AuthContext } from '../auth/domain/types';
import { ExamPackService } from './exam-pack.service';
import type { ExamPackDomainRecord } from './domain/types';
import { validatePackSchema } from './dto/exams.dto';

@Controller('packs')
@UseGuards(AuthGuard, AbilitiesGuard)
@CheckAbilities({ action: 'read', subject: 'Exam' })
export class PacksController {
  constructor(private readonly examPackService: ExamPackService) {}

  @Get(':id')
  async getPack(@Param('id') id: string, @CurrentAuth() auth: AuthContext): Promise<ExamPackDomainRecord> {
    return this.examPackService.getPack(id, schoolIdFrom(auth));
  }

  @Get(':id/download')
  async download(@Param('id') id: string, @CurrentAuth() auth: AuthContext): Promise<StreamableFile> {
    const { pack, bytes } = await this.examPackService.downloadPack(id, schoolIdFrom(auth));
    return new StreamableFile(Buffer.from(bytes), {
      type: 'application/octet-stream',
      disposition: `attachment; filename="pack-${pack.examId}-v${pack.version}.cbtpack"`,
      length: pack.sizeBytes,
    });
  }

  @Post('validate')
  @CheckAbilities({ action: 'manage', subject: 'Pack' })
  async validate(@Body() body: unknown, @CurrentAuth() auth: AuthContext): Promise<PackVerificationResult> {
    const dto = validatePackSchema.parse(body);
    return this.examPackService.validatePack({
      schoolId: schoolIdFrom(auth),
      actorUserId: auth.user.id,
      packId: dto.packId,
      bytes: dto.packBase64 ? new Uint8Array(Buffer.from(dto.packBase64, 'base64')) : undefined,
      packKey: dto.packKeyBase64 ? new Uint8Array(Buffer.from(dto.packKeyBase64, 'base64')) : undefined,
    });
  }
}

function schoolIdFrom(auth: AuthContext): string {
  if (!auth.user.schoolId) throw new ForbiddenException('A school account is required for this operation');
  return auth.user.schoolId;
}
