import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class TransferDto {
  @ApiProperty({ description: 'Amount to transfer', example: 50.0 })
  @IsNotEmpty()
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiProperty({
    description: 'Receiver email address',
    example: 'client@example.com',
    required: false,
  })
  @IsOptional()
  @IsEmail()
  recipientEmail?: string;

  @ApiProperty({
    description: 'Receiver user ID',
    example: 'uuid-string',
    required: false,
  })
  @IsOptional()
  @IsString()
  recipientId?: string;
}
