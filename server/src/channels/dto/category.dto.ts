import { IsString, IsOptional, IsNumber, MinLength, MaxLength } from 'class-validator';

export class CreateCategoryDto {
  @IsString()
  serverId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;
}

export class UpdateCategoryDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsNumber()
  position?: number;
}
