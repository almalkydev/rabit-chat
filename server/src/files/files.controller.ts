import {
  Controller,
  Post,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  Param,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { FilesService } from './files.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

@Controller('files')
@UseGuards(JwtAuthGuard)
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  async uploadFile(@UploadedFile() file: any) {
    if (!file) throw new BadRequestException('No file provided');
    return this.filesService.saveFile(file);
  }

  @Post('upload/image/:folder')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  async uploadImage(
    @UploadedFile() file: any,
    @Param('folder') folder: string,
  ) {
    if (!file) throw new BadRequestException('No file provided');
    const allowedFolders = ['avatars', 'banners', 'chatapp', 'servers'];
    const safeFolder = allowedFolders.includes(folder) ? `chatapp/${folder}` : 'chatapp';
    return this.filesService.uploadImage(file, safeFolder);
  }
}
