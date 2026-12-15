import { IsEmail, IsOptional, IsString, MaxLength, MinLength, Matches } from 'class-validator';

export class RegisterDto {
  @IsEmail({}, { message: 'Email không đúng định dạng.' })
  email: string;

  @IsString()
  @MinLength(3, { message: 'Tên tài khoản tối thiểu 3 ký tự.' })
  @MaxLength(32, { message: 'Tên tài khoản tối đa 32 ký tự.' })
  @Matches(/^[a-zA-Z0-9_]+$/, { message: 'Tên tài khoản chỉ gồm chữ cái, số và dấu gạch dưới.' })
  username: string;

  @IsString()
  @MinLength(6, { message: 'Mật khẩu tối thiểu 6 ký tự.' })
  @MaxLength(72, { message: 'Mật khẩu tối đa 72 ký tự.' })
  password: string;
}

export class LoginDto {
  @IsString()
  @MinLength(3)
  identifier: string; // email or username

  @IsString()
  @MinLength(6)
  password: string;
}

export class RefreshTokenDto {
  @IsOptional()
  @IsString()
  refreshToken?: string;
}
