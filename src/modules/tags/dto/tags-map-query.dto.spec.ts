import { describe, it, expect } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TagsMapQueryDto } from './tags-map-query.dto';
import { TAGS_MAP_MAX_IDS } from '../../../common/constants/pagination';

describe('TagsMapQueryDto', () => {
  function createDto(ids?: string): TagsMapQueryDto {
    return plainToInstance(TagsMapQueryDto, ids === undefined ? {} : { ids });
  }

  async function validateDto(dto: TagsMapQueryDto) {
    return validate(dto);
  }

  const validUuid = (index: number) =>
    `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;

  describe('ids', () => {
    it('aceita quando ids não é informado', async () => {
      const dto = createDto();

      const errors = await validateDto(dto);

      expect(errors).toHaveLength(0);
      expect(dto.ids).toBeUndefined();
    });

    it('aceita quando ids é informado vazio', async () => {
      const dto = createDto('');

      const errors = await validateDto(dto);

      expect(errors).toHaveLength(0);
      expect(dto.ids).toEqual([]);
    });

    it('aceita quantidade de IDs dentro do limite permitido', async () => {
      const ids = Array.from({ length: TAGS_MAP_MAX_IDS }, (_, index) =>
        validUuid(index + 1),
      ).join(',');

      const dto = createDto(ids);

      const errors = await validateDto(dto);

      expect(errors).toHaveLength(0);
      expect(dto.ids).toHaveLength(TAGS_MAP_MAX_IDS);
    });

    it('rejeita quantidade de IDs acima do limite permitido', async () => {
      const ids = Array.from({ length: TAGS_MAP_MAX_IDS + 1 }, (_, index) =>
        validUuid(index + 1),
      ).join(',');

      const dto = createDto(ids);

      const errors = await validateDto(dto);

      expect(errors).toHaveLength(1);
      expect(errors[0].property).toBe('ids');
      expect(errors[0].constraints).toHaveProperty('arrayMaxSize');
      expect(errors[0].constraints?.arrayMaxSize).toBe(
        `Informe no máximo ${TAGS_MAP_MAX_IDS} IDs de eventos`,
      );
    });

    it('remove IDs duplicados', async () => {
      const uuid = validUuid(1);
      const dto = createDto(`${uuid},${uuid}`);

      const errors = await validateDto(dto);

      expect(errors).toHaveLength(0);
      expect(dto.ids).toEqual([uuid]);
    });

    it('remove espaços em branco dos IDs', async () => {
      const uuid = validUuid(1);
      const dto = createDto(` ${uuid} , ${validUuid(2)} `);

      const errors = await validateDto(dto);

      expect(errors).toHaveLength(0);
      expect(dto.ids).toEqual([uuid, validUuid(2)]);
    });

    it('rejeita IDs que não possuem formato UUID válido', async () => {
      const dto = createDto('evento-invalido');

      const errors = await validateDto(dto);

      expect(errors).toHaveLength(1);
      expect(errors[0].constraints).toHaveProperty('isUuid');
    });

    it('normaliza parâmetros ids repetidos e remove duplicados', async () => {
      const uuid1 = validUuid(1);
      const uuid2 = validUuid(2);

      const dto = plainToInstance(TagsMapQueryDto, {
        ids: [uuid1, uuid2, uuid1],
      });

      const errors = await validateDto(dto);

      expect(errors).toHaveLength(0);
      expect(dto.ids).toEqual([uuid1, uuid2]);
    });
  });
});
