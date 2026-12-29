import { JwtStrategy } from '@/modules/auth/strategies/jwt.strategy';
import { originAllowed } from '@/config/cors.config';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import {
  Notification,

} from '@/modules/notifications/entities/notification.entity';
import { NotificationTargetType } from '@/modules/notifications/enums/target-type.enum';

@WebSocketGateway({
  namespace: '/notifications',
  cors: {
    origin: (origin, callback) => callback(null, originAllowed(origin, process.env.CORS_ORIGINS ?? '')),
    credentials: false,
  },
  allowRequest: (request, callback) =>
    callback(null, originAllowed(request.headers.origin, process.env.CORS_ORIGINS ?? '')),
})
export class NotificationGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(NotificationGateway.name);
  constructor(
    private readonly session: JwtStrategy,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  // ─────────────────────────────────────────────────────────────
  // LIFECYCLE
  // ─────────────────────────────────────────────────────────────
  async handleConnection(client: Socket) {
    try {
      const token =
        client.handshake.auth?.token ||
        client.handshake?.headers?.authorization?.replace('Bearer ', '');
      if (!token) {
        client.disconnect();
        return;
      }

      const payload = this.jwtService.verify(token, {
        secret: this.configService.get<string>('JWT_SECRET'),
      });

      await this.session.validate(payload);
      client.data.userId = payload.sub;
      client.data.role = payload.role;
      client.data.collegeId = payload.collegeId;
      client.data.sectionId = payload.sectionId;

      // join rooms based on user attributes
      await client.join(`user:${payload.sub}`);
      await client.join(`role:${payload.role}`);
      if (payload.collegeId) await client.join(`college:${payload.collegeId}`);
      if (payload.sectionId)
        await client.join(`sectionId:${payload.sectionId}`);

      await client.join('broadcast:all');

      this.logger.log(`Client connected: ${client.id} (user:${payload.sub})`);
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(
          `Connection rejected - invalid token: ${error.message}`,
        );
        client.disconnect();
      }
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  // ─────────────────────────────────────────────────────────────
  // CLIENT EVENTS
  // ─────────────────────────────────────────────────────────────

  /** Client subscribes to get their current unread count on connect */
  @SubscribeMessage('get:unread-count')
  handleGetUnreadCount(@ConnectedSocket() client: Socket): void {
    client.emit('unread: count', { userId: client.data.userId });
  }

  // ─────────────────────────────────────────────────────────────
  // SERVER EMISSIONS (called from NotificationsService)
  // ─────────────────────────────────────────────────────────────

  /**
   * Broadcast a new notification to the appropriate socket.io room(s).
   * Falls back to per-user emit for INDIVIDUAL targeting.
   */
  broadcastNotification(
    notification: Notification,
    recipients: string[],
    targetType: NotificationTargetType,
    targetValue?: string | null,
  ): void {

    const payload = {
      id: notification.id,
      title: notification.title,
      description: notification.description,
      targetType,
      targetValue,
      createdAt: notification.createdAt,
      isRead: false,
    };

    switch (targetType) {
      case NotificationTargetType.ALL:
        this.server.to('broadcast:all').emit('notification:new', payload);
        break;

      case NotificationTargetType.ROLE:
        this.server.to(`role:${targetValue}`).emit('notification:new', payload);
        break;
      // case NotificationTargetType.COLLEGES:
      //   this.server.to(`role:${targetValue}`).emit('notification:new', payload);
      //   break;
      case NotificationTargetType.INDIVIDUAL:
        this.server
          .to(`college:${targetValue}`)
          .emit('notification:new', payload);
        break;
      // case NotificationTargetType.SECTION:
      //   this.server
      //     .to(`section:${targetValue}`)
      //     .emit('notification:new', payload);
      //   break;
    }

    this.logger.log(
      `Emitted notification:new -> room "${targetType}:${targetValue ?? 'all'}"`,
    );
  }

  /** Emit updated unread badge count to a specific user */
  emitUnreadCount(userId: string, count: number): void {
    this.server
      .to(`user:${userId}`)
      .emit('notification:unread-count', { count });
  }
}
