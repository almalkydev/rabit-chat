import { IsString, IsIn } from 'class-validator';

export class MarkReadDto {
  @IsString()
  @IsIn(['conversation', 'channel'])
  scopeType!: 'conversation' | 'channel';

  @IsString()
  scopeId!: string;
}
