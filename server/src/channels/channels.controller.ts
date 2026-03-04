import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ChannelsService } from './channels.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CreateChannelDto } from './dto/create-channel.dto';
import { UpdateChannelDto } from './dto/update-channel.dto';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';

@Controller('channels')
@UseGuards(JwtAuthGuard)
export class ChannelsController {
  constructor(private readonly channelsService: ChannelsService) {}

  @Get()
  getChannels(@CurrentUser('id') userId: string) {
    return this.channelsService.getChannels(userId);
  }

  @Get('mine')
  getMyChannels(@CurrentUser('id') userId: string) {
    return this.channelsService.getMyChannels(userId);
  }

  /* ---- Category endpoints (must be before :id) ---- */

  @Get('categories/:serverId')
  getCategories(
    @Param('serverId') serverId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.channelsService.getCategories(serverId, userId);
  }

  @Post('categories')
  createCategory(
    @Body() body: CreateCategoryDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.channelsService.createCategory(body.serverId, body.name, userId);
  }

  @Patch('categories/:id')
  updateCategory(
    @Param('id') id: string,
    @Body() body: UpdateCategoryDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.channelsService.updateCategory(id, body, userId);
  }

  @Delete('categories/:id')
  deleteCategory(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.channelsService.deleteCategory(id, userId);
  }

  /* ---- Channel endpoints ---- */

  @Get(':id')
  getChannel(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.channelsService.getChannel(id, userId);
  }

  @Post()
  create(
    @Body() dto: CreateChannelDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.channelsService.create(dto, userId);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateChannelDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.channelsService.update(id, dto, userId);
  }

  @Post(':id/join')
  join(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.channelsService.join(id, userId);
  }

  @Delete(':id/leave')
  leave(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.channelsService.leave(id, userId);
  }

  @Post(':id/members')
  addMember(
    @Param('id') id: string,
    @Body('userId') targetUserId: string,
    @CurrentUser('id') requesterId: string,
  ) {
    return this.channelsService.addMember(id, targetUserId, requesterId);
  }
}
