import { Contribuinte } from '@prisma/client';

export interface IContributorRepository {
  findAll(): Promise<Contribuinte[]>;
  countAll(): Promise<number>;
}

export const CONTRIBUTOR_REPOSITORY = Symbol('CONTRIBUTOR_REPOSITORY');
