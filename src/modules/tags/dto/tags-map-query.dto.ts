import { ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsOptional, IsUUID } from 'class-validator';
import { Transform } from 'class-transformer';
import { UPCOMING_LIST_LIMIT } from '../../../common/constants/pagination';

export class TagsMapQueryDto {
  @ApiPropertyOptional({
    description: 'IDs dos eventos separados por vírgula',
    example:
      '11111111-1111-4111-8111-111111111111,22222222-2222-4222-8222-222222222222',
    type: String,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') {
      return value;
    }

    return [...new Set(value.split(',').map((id: string) => id.trim()))];
  })
  @IsArray()
  @ArrayMaxSize(UPCOMING_LIST_LIMIT, {
    message: `Informe no máximo ${UPCOMING_LIST_LIMIT} IDs de eventos`,
  })
  @IsUUID('all', { each: true })
  ids?: string[];
}
