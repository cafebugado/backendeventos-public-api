import {
  Comunidade,
  Evento,
  GaleriaAlbum,
  GaleriaFoto,
  UserProfile,
} from '@prisma/client';

export type GaleriaFotoFields = Pick<
  GaleriaFoto,
  'id' | 'url' | 'legenda' | 'ordem' | 'uploaded_by' | 'created_at'
>;

export type GaleriaAlbumWithRelations = Pick<
  GaleriaAlbum,
  'id' | 'created_at' | 'created_by'
> & {
  evento: Pick<Evento, 'nome' | 'data_evento'> | null;
  comunidade: Pick<Comunidade, 'nome'> | null;
  /** No máximo `MAX_PHOTOS_PER_ALBUM` fotos, já ordenadas. */
  fotos: GaleriaFotoFields[];
  /** Total real de fotos do álbum; pode ser maior que `fotos.length`. */
  total_fotos: number;
  /** `true` quando o álbum tinha mais fotos que o limite e `fotos` foi cortado. */
  fotos_truncadas: boolean;
};

export interface IGalleryRepository {
  findAlbumsPublic(): Promise<GaleriaAlbumWithRelations[]>;
  countAlbumsPublic(): Promise<number>;
  findUserProfilesByIds(userIds: string[]): Promise<UserProfile[]>;
}

export const GALLERY_REPOSITORY = Symbol('GALLERY_REPOSITORY');
