import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Query,
  Param,
  Headers,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { TransactionsService } from './transactions.service.js';
import { DepositDto } from './dto/deposit.dto.js';
import { TransferDto } from './dto/transfer.dto.js';
import { TransactionQueryDto } from './dto/transaction-query.dto.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';

@ApiTags('transactions')
@Controller('transactions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Post('deposit')
  @ApiOperation({ summary: 'Deposit funds to current account' })
  @ApiResponse({ status: 201, description: 'Deposit successful' })
  async deposit(
    @Request() req,
    @Body() depositDto: DepositDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.transactionsService.deposit(
      req.user.userId,
      depositDto.amount,
      idempotencyKey,
    );
  }

  @Post('transfer')
  @ApiOperation({ summary: 'Transfer funds to another user' })
  @ApiResponse({ status: 201, description: 'Transfer successful' })
  async transfer(
    @Request() req,
    @Body() transferDto: TransferDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.transactionsService.transfer(
      req.user.userId,
      transferDto,
      idempotencyKey,
    );
  }

  @Get()
  @ApiOperation({ summary: 'Get transaction history (paginated)' })
  @ApiResponse({ status: 200, description: 'List of transactions' })
  async findAll(@Request() req, @Query() query: TransactionQueryDto) {
    return this.transactionsService.findAll(req.user, query);
  }

  @Patch(':id/cancel')
  @ApiOperation({ summary: 'Cancel a transaction' })
  @ApiResponse({
    status: 200,
    description: 'Transaction cancelled and balance reverted',
  })
  async cancel(@Request() req, @Param('id') id: string) {
    return this.transactionsService.cancel(req.user.userId, req.user.role, id);
  }
}
