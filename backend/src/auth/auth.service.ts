import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuthUser } from '../common/decorators/auth.decorators';
import { orNotFound } from '../common/utils/find-or-fail';
import { PrismaService } from '../prisma/prisma.service';

// Hash válido de una contraseña cualquiera: se compara aunque el correo no exista,
// para que el tiempo de respuesta no revele qué correos están registrados.
const DUMMY_HASH = bcrypt.hashSync('contraseña-inexistente', 10);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) {
      // Mismo mensaje en ambos casos: no se revela si el correo existe.
      throw new UnauthorizedException('Correo o contraseña incorrectos');
    }
    const profile: AuthUser = { id: user.id, email: user.email, name: user.name, role: user.role };
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });
    return { accessToken, user: profile };
  }

  async me(userId: number): Promise<AuthUser> {
    const user = orNotFound(
      await this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, email: true, name: true, role: true },
      }),
      'Usuario no encontrado',
    );
    return user;
  }
}
