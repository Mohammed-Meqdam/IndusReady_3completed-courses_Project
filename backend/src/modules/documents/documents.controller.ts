import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { ApiEnvelopeResponse, ApiErrorResponses, CurrentUser, Roles } from '@common/decorators';
import { attachmentDisposition } from '@common/utils/content-disposition.util';
import { Role } from '@shared/constants';
import type { AuthUser } from '@shared/interfaces';
import { DocumentsService, UploadedFileInput } from './documents.service';
import {
  DocumentResponseDto,
  ReplaceDocumentFileBodyDto,
  UploadDocumentBodyDto,
  UploadDocumentDto,
} from './dto/document.dto';

const AUTH_ERRORS = [
  'UNAUTHENTICATED',
  'TOKEN_INVALID',
  'ACCOUNT_SUSPENDED',
  'ROLE_NOT_ALLOWED',
] as const;
const FILE_ERRORS = ['VALIDATION_FAILED', 'FILE_TOO_LARGE', 'FILE_TYPE_NOT_ALLOWED'] as const;

/** The parts of multer's in-memory file we use (its global Express types aren't loaded here). */
interface MulterFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
}

const toInput = (f: MulterFile | undefined): UploadedFileInput | undefined =>
  f && { buffer: f.buffer, originalName: f.originalname, declaredMimeType: f.mimetype };

@ApiTags('documents')
@ApiBearerAuth()
@Controller('documents')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Roles(Role.STUDENT)
  @Post()
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({
    summary: 'Upload a document (multipart: `file` + `type`)',
    description:
      'Allowed types: CV pdf/docx; CERTIFICATE pdf/png/jpg; SUPPORTING pdf/png/jpg/docx; PROFILE_PHOTO png/jpg/webp. ' +
      'The file content is checked, not only its name. Max size MAX_UPLOAD_MB (default 5 MB); at most 20 documents per student.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: UploadDocumentBodyDto })
  @ApiEnvelopeResponse(DocumentResponseDto, { status: 201 })
  @ApiErrorResponses(...FILE_ERRORS, 'BUSINESS_RULE_VIOLATION', ...AUTH_ERRORS)
  upload(
    @CurrentUser() user: AuthUser,
    @Body() dto: UploadDocumentDto,
    @UploadedFile() file: MulterFile | undefined,
  ): Promise<DocumentResponseDto> {
    return this.documents.upload(user, dto.type, toInput(file));
  }

  @Roles(Role.STUDENT)
  @Get('me')
  @ApiOperation({ summary: 'My documents, newest first' })
  @ApiEnvelopeResponse(DocumentResponseDto, { isArray: true })
  @ApiErrorResponses(...AUTH_ERRORS)
  listMine(@CurrentUser() user: AuthUser): Promise<DocumentResponseDto[]> {
    return this.documents.listMine(user);
  }

  @Get(':id/download')
  @ApiOperation({
    summary: 'Download a document',
    description:
      'The owner, or an APPROVED company the student shares documents with (profile visibility VERIFIED_COMPANIES, ' +
      'or an application to that company). Everyone else gets 404. Returns the raw file, not a JSON envelope.',
  })
  @ApiProduces('application/octet-stream')
  @ApiOkResponse({ description: 'The file', schema: { type: 'string', format: 'binary' } })
  @ApiErrorResponses(
    'NOT_FOUND',
    'VALIDATION_FAILED',
    'UNAUTHENTICATED',
    'TOKEN_INVALID',
    'ACCOUNT_SUSPENDED',
  )
  async download(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<StreamableFile> {
    const file = await this.documents.download(user, id);
    return new StreamableFile(file.stream, {
      type: file.mimeType,
      length: file.sizeBytes,
      disposition: attachmentDisposition(file.fileName),
    });
  }

  @Roles(Role.STUDENT)
  @Put(':id/file')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({
    summary: 'Replace the file of one of my documents (same type rules as upload)',
    description:
      'For CV documents this creates a NEW document (new id, counts toward the 20) and keeps the old CV unchanged, ' +
      'because applications stay linked to the exact CV they were sent with. Other types keep their id.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: ReplaceDocumentFileBodyDto })
  @ApiEnvelopeResponse(DocumentResponseDto)
  @ApiErrorResponses(...FILE_ERRORS, 'BUSINESS_RULE_VIOLATION', 'NOT_FOUND', ...AUTH_ERRORS)
  replace(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: MulterFile | undefined,
  ): Promise<DocumentResponseDto> {
    return this.documents.replaceFile(user, id, toInput(file));
  }

  @Roles(Role.STUDENT)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete one of my documents (record and file)',
    description:
      'A CV attached to an active application (not WITHDRAWN or REJECTED) cannot be deleted: 409 DOCUMENT_IN_USE.',
  })
  @ApiNoContentResponse({ description: 'Deleted' })
  @ApiErrorResponses('DOCUMENT_IN_USE', 'NOT_FOUND', 'VALIDATION_FAILED', ...AUTH_ERRORS)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.documents.delete(user, id);
  }
}
