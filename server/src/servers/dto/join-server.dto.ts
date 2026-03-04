import { IsOptional, IsString } from 'class-validator';

export class JoinServerDto {
  @IsOptional()
  @IsString()
  inviteCode?: string;
}
