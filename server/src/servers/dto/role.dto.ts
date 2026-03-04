import { IsString, IsOptional, IsNumber, IsBoolean, IsArray, IsIn, MinLength, MaxLength } from 'class-validator';

export class CreateRoleDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  color?: string;

  /** Permission bitfield as decimal string */
  @IsOptional()
  @IsString()
  permissions?: string;

  @IsOptional()
  @IsNumber()
  position?: number;

  @IsOptional()
  @IsBoolean()
  hoist?: boolean;

  @IsOptional()
  @IsBoolean()
  mentionable?: boolean;
}

export class UpdateRoleDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  color?: string;

  /** Permission bitfield as decimal string */
  @IsOptional()
  @IsString()
  permissions?: string;

  @IsOptional()
  @IsNumber()
  position?: number;

  @IsOptional()
  @IsBoolean()
  hoist?: boolean;

  @IsOptional()
  @IsBoolean()
  mentionable?: boolean;
}

export class ReorderRolesDto {
  @IsArray()
  @IsString({ each: true })
  roleIds!: string[];
}

export class ChannelOverrideDto {
  @IsString()
  @IsIn(['role', 'member'])
  targetType!: 'role' | 'member';

  @IsString()
  targetId!: string;

  /** Bitfield as decimal string */
  @IsOptional()
  @IsString()
  allow?: string;

  /** Bitfield as decimal string */
  @IsOptional()
  @IsString()
  deny?: string;
}
