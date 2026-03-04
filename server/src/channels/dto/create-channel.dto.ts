import {
  IsString,
  IsOptional,
  IsIn,
  MinLength,
  MaxLength,
} from 'class-validator';

export class CreateChannelDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsString()
  @IsIn(['public', 'private'])
  type?: 'public' | 'private';

  @IsOptional()
  @IsString()
  @IsIn(['text', 'voice'])
  kind?: 'text' | 'voice';

  @IsOptional()
  @IsString()
  serverId?: string;

  @IsOptional()
  @IsString()
  categoryId?: string;
}
