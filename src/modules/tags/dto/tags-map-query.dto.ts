import { ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsOptional, IsUUID } from 'class-validator';
import { Transform } from 'class-transformer';
import { TAGS_MAP_MAX_IDS } from '../../../common/constants/pagination';

export class TagsMapQueryDto {
  @ApiPropertyOptional({
    description: 'IDs dos eventos separados por vírgula',
    example:
      '11111111-1111-4111-8111-111111111111,22222222-2222-4222-8222-222222222222',
    type: String,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value === 'string') {
      value = value.trim() === '' ? [] : value.split(',');
    }

    if (!Array.isArray(value)) {
      return value;
    }

    return [
      ...new Set(
        value
          .filter((id): id is string => typeof id === 'string')
          .map((id) => id.trim())
          .filter((id) => id !== ''),
      ),
    ];
  })
  @IsArray()
  @ArrayMaxSize(TAGS_MAP_MAX_IDS, {
    message: `Informe no máximo ${TAGS_MAP_MAX_IDS} IDs de eventos`,
  })
  @IsUUID('all', { each: true })
  ids?: string[];
}
