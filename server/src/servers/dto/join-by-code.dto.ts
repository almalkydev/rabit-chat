import { IsString, MinLength, MaxLength } from 'class-validator';

export class JoinByCodeDto {
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  inviteCode!: string;
}
