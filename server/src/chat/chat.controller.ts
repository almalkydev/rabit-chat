import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ChatService } from './chat.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { CreateMessageDto } from './dto/create-message.dto';

@Controller('chat')
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  /* ── Conversations ── */

  @Get('conversations')
  getConversations(@CurrentUser('id') userId: string) {
    return this.chatService.getConversations(userId);
  }

  @Post('conversations')
  createConversation(
    @Body() dto: CreateConversationDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.chatService.createConversation(dto, userId);
  }

  @Get('conversations/:id')
  getConversation(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.chatService.getConversation(id, userId);
  }

  /* ── Messages (DM) ── */

  @Get('conversations/:id/messages')
  getMessages(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    return this.chatService.getMessages(id, userId, limit ?? 50, offset ?? 0);
  }

  /* ── Channel Messages ── */

  @Get('channels/:id/messages')
  getChannelMessages(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    return this.chatService.getChannelMessages(id, userId, limit ?? 50, offset ?? 0);
  }

  /* ── Send message (works for both conversations and channels) ── */

  @Post('messages')
  sendMessage(
    @Body() dto: CreateMessageDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.chatService.createMessage(dto, userId);
  }

  /* ── Edit / Delete ── */

  @Patch('messages/:id')
  editMessage(
    @Param('id') id: string,
    @Body('text') text: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.chatService.editMessage(id, userId, text);
  }

  @Delete('messages/:id')
  deleteMessage(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.chatService.deleteMessage(id, userId);
  }

  /* ── Threads ── */

  @Get('threads/:parentId')
  getThread(
    @Param('parentId') parentId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.chatService.getThread(parentId, userId);
  }

  /* ── Reactions ── */

  @Post('messages/:id/reactions')
  addReaction(
    @Param('id') messageId: string,
    @Body('emoji') emoji: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.chatService.addReaction(messageId, userId, emoji);
  }

  @Delete('messages/:id/reactions/:emoji')
  removeReaction(
    @Param('id') messageId: string,
    @Param('emoji') emoji: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.chatService.removeReaction(messageId, userId, emoji);
  }

  /* ── Search ── */

  @Get('search')
  search(
    @Query('q') query: string,
    @Query('channelId') channelId: string | undefined,
    @CurrentUser('id') userId: string,
  ) {
    return this.chatService.searchMessages(userId, query, channelId);
  }

  /* ── Shared content ── */

  @Get('conversations/:id/files')
  getSharedFiles(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.chatService.getSharedFiles(id, userId);
  }

  @Get('conversations/:id/media')
  getSharedMedia(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.chatService.getSharedMedia(id, userId);
  }

  /* ── Pin/Unpin Messages ── */

  @Post('messages/:id/pin')
  pinMessage(
    @Param('id') messageId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.chatService.pinMessage(messageId, userId);
  }

  @Delete('messages/:id/pin')
  unpinMessage(
    @Param('id') messageId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.chatService.unpinMessage(messageId, userId);
  }

  @Get('channels/:channelId/pinned')
  getChannelPinnedMessages(
    @Param('channelId') channelId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.chatService.getPinnedMessages(channelId, undefined, userId);
  }

  @Get('conversations/:conversationId/pinned')
  getConversationPinnedMessages(
    @Param('conversationId') conversationId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.chatService.getPinnedMessages(undefined, conversationId, userId);
  }
}
