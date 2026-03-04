import { IsBoolean, IsString, IsIn } from 'class-validator';

export class MuteScopeDto {
  @IsString()
  @IsIn(['conversation', 'channel'])
  scopeType!: 'conversation' | 'channel';

  @IsString()
  scopeId!: string;

  @IsBoolean()
  muted!: boolean;
}
