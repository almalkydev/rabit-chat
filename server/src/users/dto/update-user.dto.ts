import {
  IsOptional,
  IsString,
  IsBoolean,
  IsDateString,
  IsIn,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  name?: string;

  @IsOptional()
  @IsString()
  @Matches(/^@\w{3,20}$/, {
    message: 'Username must start with @ followed by 3-20 word characters',
  })
  username?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  bio?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  avatarColor?: string;

  @IsOptional()
  @IsString()
  textColor?: string;

  @IsOptional()
  @IsString()
  bannerColor?: string;

  @IsOptional()
  @IsString()
  avatarUrl?: string;

  @IsOptional()
  @IsString()
  bannerUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  statusMessage?: string;

  @IsOptional()
  @IsString()
  @IsIn(['online', 'idle', 'offline'])
  status?: 'online' | 'idle' | 'offline';

  @IsOptional()
  @IsBoolean()
  doNotDisturb?: boolean;

  @IsOptional()
  @IsDateString()
  dndUntil?: string;
}
