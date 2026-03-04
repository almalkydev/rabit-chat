import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { FriendsService } from './friends.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@Controller('friends')
@UseGuards(JwtAuthGuard)
export class FriendsController {
  constructor(private readonly friendsService: FriendsService) {}

  /** Get all accepted friends. */
  @Get()
  getFriends(@CurrentUser('id') userId: string) {
    return this.friendsService.getFriends(userId);
  }

  /** Get pending incoming requests. */
  @Get('requests/incoming')
  getIncoming(@CurrentUser('id') userId: string) {
    return this.friendsService.getIncomingRequests(userId);
  }

  /** Get pending outgoing requests. */
  @Get('requests/outgoing')
  getOutgoing(@CurrentUser('id') userId: string) {
    return this.friendsService.getOutgoingRequests(userId);
  }

  /** Get blocked users. */
  @Get('blocked')
  getBlocked(@CurrentUser('id') userId: string) {
    return this.friendsService.getBlocked(userId);
  }

  /** Get friendship status with a specific user. */
  @Get('status/:targetId')
  getStatus(
    @CurrentUser('id') userId: string,
    @Param('targetId') targetId: string,
  ) {
    return this.friendsService.getStatus(userId, targetId);
  }

  /** Send a friend request. */
  @Post('request/:addresseeId')
  sendRequest(
    @CurrentUser('id') userId: string,
    @Param('addresseeId') addresseeId: string,
  ) {
    return this.friendsService.sendRequest(userId, addresseeId);
  }

  /** Accept a friend request. */
  @Post('accept/:friendshipId')
  acceptRequest(
    @CurrentUser('id') userId: string,
    @Param('friendshipId') friendshipId: string,
  ) {
    return this.friendsService.acceptRequest(userId, friendshipId);
  }

  /** Reject a friend request. */
  @Delete('reject/:friendshipId')
  rejectRequest(
    @CurrentUser('id') userId: string,
    @Param('friendshipId') friendshipId: string,
  ) {
    return this.friendsService.rejectRequest(userId, friendshipId);
  }

  /** Remove a friend. */
  @Delete('remove/:targetId')
  removeFriend(
    @CurrentUser('id') userId: string,
    @Param('targetId') targetId: string,
  ) {
    return this.friendsService.removeFriend(userId, targetId);
  }

  /** Block a user. */
  @Post('block/:targetId')
  blockUser(
    @CurrentUser('id') userId: string,
    @Param('targetId') targetId: string,
  ) {
    return this.friendsService.blockUser(userId, targetId);
  }

  /** Unblock a user. */
  @Delete('unblock/:targetId')
  unblockUser(
    @CurrentUser('id') userId: string,
    @Param('targetId') targetId: string,
  ) {
    return this.friendsService.unblockUser(userId, targetId);
  }
}
