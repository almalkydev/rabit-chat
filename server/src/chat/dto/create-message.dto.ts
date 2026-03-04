import { IsString, IsOptional, MaxLength, Matches } from 'class-validator';

export class CreateMessageDto {
  @IsOptional()
  @IsString()
  conversationId?: string;

  @IsOptional()
  @IsString()
  channelId?: string;

  @IsOptional()
  @IsString()
  parentId?: string;

  @IsOptional()
  @IsString()
  replyToId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  text?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  @Matches(/^(https?:\/\/|\/uploads\/)/, { message: 'Image URL must be a valid HTTP(S) or /uploads/ path' })
  imageUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  fileName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  fileSize?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  @Matches(/^(https?:\/\/|\/uploads\/)/, { message: 'File URL must be a valid HTTP(S) or /uploads/ path' })
  fileUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  @Matches(/^(https?:\/\/|\/uploads\/)/, { message: 'Thumbnail must be a valid HTTP(S) or /uploads/ path' })
  fileThumbnail?: string;
}
