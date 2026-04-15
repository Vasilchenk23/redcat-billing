import {
  Injectable,
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, IsNull } from 'typeorm';
import { HttpService } from '@nestjs/axios';
import { User } from '../../entities/user.entity.js';
import { Transaction } from '../../entities/transaction.entity.js';
import { IdempotencyRecord } from '../../entities/idempotency-record.entity.js';
import { TransactionType } from '../../enums/transaction-type.enum.js';
import { TransactionStatus } from '../../enums/transaction-status.enum.js';
import { Role } from '../../enums/role.enum.js';
import { TransferDto } from './dto/transfer.dto.js';
import { TransactionQueryDto } from './dto/transaction-query.dto.js';
import { lastValueFrom } from 'rxjs';

@Injectable()
export class TransactionsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Transaction)
    private readonly transRepo: Repository<Transaction>,
    private readonly httpService: HttpService,
  ) {}

  async deposit(userId: string, amount: number, idempotencyKey?: string) {
    return this.dataSource.transaction(async (manager) => {
      if (idempotencyKey) {
        const existing = await manager.findOneBy(IdempotencyRecord, {
          key: idempotencyKey,
        });
        if (existing) return existing.response;
      }

      const user = await manager.findOne(User, {
        where: { id: userId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!user) throw new NotFoundException('User not found');

      const newBalance = (parseFloat(user.balance) + amount).toFixed(2);
      user.balance = newBalance;
      await manager.save(user);

      const transaction = manager.create(Transaction, {
        amount: amount.toString(),
        type: TransactionType.Deposit,
        status: TransactionStatus.Completed,
        toUser: user,
      });

      const savedTx = await manager.save(transaction);
      this.sendWebhook(savedTx);

      if (idempotencyKey) {
        await manager.save(IdempotencyRecord, {
          key: idempotencyKey,
          response: savedTx,
        });
      }

      return savedTx;
    });
  }

  async transfer(
    senderId: string,
    transferDto: TransferDto,
    idempotencyKey?: string,
  ) {
    const { amount, recipientEmail, recipientId } = transferDto;

    return this.dataSource.transaction(async (manager) => {
      if (idempotencyKey) {
        const existing = await manager.findOneBy(IdempotencyRecord, {
          key: idempotencyKey,
        });
        if (existing) return existing.response;
      }

      const sender = await manager.findOne(User, {
        where: { id: senderId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!sender) throw new NotFoundException('Sender not found');
      if (parseFloat(sender.balance) < amount) {
        throw new BadRequestException('Insufficient funds');
      }

      let receiver: User | null = null;
      if (recipientId) {
        receiver = await manager.findOne(User, {
          where: { id: recipientId },
          lock: { mode: 'pessimistic_write' },
        });
      } else if (recipientEmail) {
        receiver = await manager.findOne(User, {
          where: { email: recipientEmail },
          lock: { mode: 'pessimistic_write' },
        });
      }

      if (!receiver) throw new NotFoundException('Recipient not found');
      if (receiver.id === sender.id)
        throw new BadRequestException('Cannot transfer to self');

      sender.balance = (parseFloat(sender.balance) - amount).toFixed(2);
      receiver.balance = (parseFloat(receiver.balance) + amount).toFixed(2);

      await manager.save(sender);
      await manager.save(receiver);

      const transaction = manager.create(Transaction, {
        amount: amount.toString(),
        type: TransactionType.Transfer,
        status: TransactionStatus.Completed,
        fromUser: sender,
        toUser: receiver,
      });

      const savedTx = await manager.save(transaction);
      this.sendWebhook(savedTx);

      if (idempotencyKey) {
        await manager.save(IdempotencyRecord, {
          key: idempotencyKey,
          response: savedTx,
        });
      }

      return savedTx;
    });
  }

  async findAll(user: any, query: TransactionQueryDto) {
    const { page = 1, limit = 10 } = query;
    const qb = this.transRepo
      .createQueryBuilder('tx')
      .leftJoinAndSelect('tx.fromUser', 'fromUser')
      .leftJoinAndSelect('tx.toUser', 'toUser')
      .orderBy('tx.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (user.role !== Role.Admin) {
      qb.where('tx.fromUser = :userId OR tx.toUser = :userId', {
        userId: user.userId,
      });
    }

    const [items, total] = await qb.getManyAndCount();
    return {
      items,
      total,
      page,
      limit,
    };
  }

  async cancel(userId: string, userRole: Role, transId: string) {
    return this.dataSource.transaction(async (manager) => {
      const tx = await manager.findOne(Transaction, {
        where: { id: transId },
        relations: ['fromUser', 'toUser'],
      });

      if (!tx) throw new NotFoundException('Transaction not found');
      if (tx.status !== TransactionStatus.Completed) {
        throw new BadRequestException(
          'Only completed transactions can be cancelled',
        );
      }

      const isOwner = tx.fromUser?.id === userId || tx.toUser?.id === userId;
      if (userRole !== Role.Admin) {
        if (!isOwner) {
          throw new UnauthorizedException(
            'Not authorized to cancel this transaction',
          );
        }
      }

      if (tx.type === TransactionType.Transfer) {
        const sender = await manager.findOne(User, {
          where: { id: tx.fromUser.id },
          lock: { mode: 'pessimistic_write' },
        });
        const receiver = await manager.findOne(User, {
          where: { id: tx.toUser.id },
          lock: { mode: 'pessimistic_write' },
        });

        if (sender && receiver) {
          sender.balance = (
            parseFloat(sender.balance) + parseFloat(tx.amount)
          ).toFixed(2);
          receiver.balance = (
            parseFloat(receiver.balance) - parseFloat(tx.amount)
          ).toFixed(2);
          await manager.save(sender);
          await manager.save(receiver);
        }
      } else if (tx.type === TransactionType.Deposit) {
        const receiver = await manager.findOne(User, {
          where: { id: tx.toUser.id },
          lock: { mode: 'pessimistic_write' },
        });
        if (receiver) {
          receiver.balance = (
            parseFloat(receiver.balance) - parseFloat(tx.amount)
          ).toFixed(2);
          await manager.save(receiver);
        }
      }

      tx.status = TransactionStatus.Failed;
      return manager.save(tx);
    });
  }

  private async sendWebhook(payload: any) {
    const url = 'https://webhook.site/5c755790-5e00-4bbf-879f-85f94847f4da';
    try {
      await lastValueFrom(this.httpService.post(url, payload));
      console.log('Webhook sent successfully');
    } catch (error) {
      console.error('Failed to send webhook:', error.message);
    }
  }
}
