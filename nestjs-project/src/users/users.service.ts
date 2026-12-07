import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, QueryFailedError, Repository } from 'typeorm';
import { EmailAlreadyExistsException } from '../common/exceptions/auth.exceptions.js';
import { User } from './entities/user.entity.js';

export interface CreateUserInput {
  email: string;
  passwordHash: string;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async create(data: CreateUserInput, manager?: EntityManager): Promise<User> {
    const repo = manager ? manager.getRepository(User) : this.userRepository;
    const email = this.normalizeEmail(data.email);

    try {
      const user = repo.create({
        email,
        passwordHash: data.passwordHash,
      });
      return await repo.save(user);
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new EmailAlreadyExistsException();
      }
      throw error;
    }
  }

  async findByEmail(
    email: string,
    includePassword = false,
  ): Promise<User | null> {
    const normalizedEmail = this.normalizeEmail(email);

    if (includePassword) {
      return this.userRepository
        .createQueryBuilder('user')
        .addSelect('user.passwordHash')
        .where('user.email = :email', { email: normalizedEmail })
        .getOne();
    }

    return this.userRepository.findOne({
      where: { email: normalizedEmail },
    });
  }

  async findByIdWithChannel(id: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { id },
      relations: { channel: true },
    });
  }

  async markConfirmed(id: string, manager?: EntityManager): Promise<void> {
    const repo = manager ? manager.getRepository(User) : this.userRepository;
    await repo.update({ id }, { isConfirmed: true });
  }

  async updatePassword(
    id: string,
    passwordHash: string,
    manager?: EntityManager,
  ): Promise<void> {
    const repo = manager ? manager.getRepository(User) : this.userRepository;
    await repo.update({ id }, { passwordHash });
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private isUniqueViolation(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) {
      return false;
    }
    const driverError = error.driverError as { code?: string } | undefined;
    return driverError?.code === '23505';
  }
}
