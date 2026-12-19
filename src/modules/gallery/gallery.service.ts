import { Inject, Injectable, Logger } from '@nestjs/common';
import { UserProfile } from '@prisma/client';
import {
  MAX_PHOTOS_PER_ALBUM,
  SAFE_LIST_LIMIT,
} from '../../common/constants/pagination';
import { GalleryAlbumResponseDto } from './dto/gallery-album-response.dto';
import { GALLERY_REPOSITORY } from './repositories/gallery.repository.interface';
import type { IGalleryRepository } from './repositories/gallery.repository.interface';

@Injectable()
export class GalleryService {
  private readonly logger = new Logger(GalleryService.name);

  constructor(
    @Inject(GALLERY_REPOSITORY)
    private readonly galleryRepository: IGalleryRepository,
  ) {}

  /**
   * Devolve os álbuns (limitados pelo teto de segurança, e cada um com no
   * máximo MAX_PHOTOS_PER_ALBUM fotos) e o total real de álbuns. O controller
   * usa o total no header X-Total-Count.
   */
  async getPublicAlbums(): Promise<{
    items: GalleryAlbumResponseDto[];
    total: number;
  }> {
    const [albums, total] = await Promise.all([
      this.galleryRepository.findAlbumsPublic(),
      this.galleryRepository.countAlbumsPublic(),
    ]);

    if (total > SAFE_LIST_LIMIT) {
      this.logger.warn(
        `GET /gallery/albums/public truncado pelo teto SAFE_LIST_LIMIT=${SAFE_LIST_LIMIT}: retornou ${albums.length} de ${total} álbuns`,
      );
    }

    const albunsComFotosCortadas = albums.filter(
      (album) => album.fotos_truncadas,
    ).length;
    if (albunsComFotosCortadas > 0) {
      this.logger.warn(
        `GET /gallery/albums/public: ${albunsComFotosCortadas} álbum(ns) com mais de ${MAX_PHOTOS_PER_ALBUM} fotos tiveram as fotos limitadas`,
      );
    }

    const userIds = new Set<string>();
    for (const album of albums) {
      if (album.created_by) {
        userIds.add(album.created_by);
      }
      for (const foto of album.fotos) {
        if (foto.uploaded_by) {
          userIds.add(foto.uploaded_by);
        }
      }
    }

    const profiles = await this.galleryRepository.findUserProfilesByIds([
      ...userIds,
    ]);
    const profilesById = new Map<string, UserProfile>(
      profiles.map((profile) => [profile.user_id, profile]),
    );

    return {
      items: albums.map((album) =>
        GalleryAlbumResponseDto.from(album, profilesById),
      ),
      total,
    };
  }
}
