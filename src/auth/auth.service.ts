import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { DRIZZLE } from 'src/drizzle/drizzle.module';
import * as schema from '../drizzle/schema/schema';
import { User } from '../drizzle/schema/schema';
import { RegisterInterface } from './interface/interface';
import { eq } from 'drizzle-orm';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AuthService {
  constructor(
    @Inject(DRIZZLE) private db: NodePgDatabase<typeof schema>,
    private jwtService: JwtService,
    private config: ConfigService,
  ) {}

  async register(data: RegisterInterface) {
    const [user]: User[] = await this.db
      .select()
      .from(schema.userTable)
      .where(eq(schema.userTable.email, data.email));

    if (user) {
      throw new ConflictException('Email already exists , try login');
    }
    const hashedPassword = await this.hashPassword(data.password);
    const [newUser] = await this.db
      .insert(schema.userTable)
      .values({
        name: data.name,
        email: data.email,
        password: hashedPassword,
      })
      .returning();

    const { accessToken, refreshToken } = this.generateToken(newUser);

    await this.db
      .update(schema.userTable)
      .set({ refreshToken })
      .where(eq(schema.userTable.id, newUser.id))
      .returning();

    return {
      suces: true,
      data: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
      },
      accessToken,
      refreshToken,
    };
  }

  async findUserById(id: string) {
    const [user] = await this.db
      .select()
      .from(schema.userTable)
      .where(eq(schema.userTable.id, id));

    if (!user) {
      throw new ConflictException('User not found');
    }

    return user;
  }

  private async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 10);
  }

  private async ComparePassword(
    password: string,
    originalPassword: string,
  ): Promise<boolean> {
    return bcrypt.compare(password, originalPassword);
  }

  private generateToken(user: User) {
    const accessToken = this.generateAccessToken(user);
    const refreshToken = this.generateRefreshToken(user);

    return { accessToken, refreshToken };
  }

  private generateAccessToken(user: User) {
    const payload = {
      name: user.name,
      email: user.email,
      sub: user.id,
    };
    return this.jwtService.sign(payload, {
      expiresIn: '15m',
      secret: this.config.get<string>('JWT_ACESS_TOKEN_SECRET'),
    });
  }

  private generateRefreshToken(user: User) {
    const payload = {
      name: user.name,
      email: user.email,
      sub: user.id,
    };
    return this.jwtService.sign(payload, {
      expiresIn: '7d',
      secret: this.config.get<string>('JWT_REFRESH_TOKEN_SECRET'),
    });
  }
}
