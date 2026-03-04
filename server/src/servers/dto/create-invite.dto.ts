import { IsNumber, IsOptional, Min } from 'class-validator';

export class CreateInviteDto {
  /** Duration in minutes. 0 or omitted = never expires */
  @IsOptional()
  @IsNumber()
  @Min(0)
  expiresInMinutes?: number;

  /** Max number of uses. 0 or omitted = unlimited */
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxUses?: number;
}
