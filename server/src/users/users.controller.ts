import {
  Controller,
  Get,
  Delete,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UpdateUserDto } from './dto/update-user.dto';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('admin/analytics')
  getAdminAnalytics(@CurrentUser('isSystemAdmin') isSystemAdmin: boolean) {
    if (!isSystemAdmin) {
      throw new ForbiddenException('Only system admins can view analytics');
    }
    return this.usersService.getAdminAnalytics();
  }

  @Get()
  findAll(@CurrentUser('id') userId: string) {
    return this.usersService.findAll(userId);
  }

  @Get('search')
  search(
    @Query('q') query: string,
    @CurrentUser('id') userId: string,
  ) {
    if (!query?.trim()) return this.usersService.findAll(userId);
    return this.usersService.search(query.trim(), userId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.usersService.findById(id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateUserDto,
  ) {
    if (id !== userId) {
      throw new ForbiddenException('You can only update your own profile');
    }
    return this.usersService.update(id, dto);
  }

  @Delete(':id')
  deleteUser(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('isSystemAdmin') isSystemAdmin: boolean,
  ) {
    if (!isSystemAdmin) {
      throw new ForbiddenException('Only system admins can delete users');
    }

    return this.usersService.deleteUser(id, userId);
  }
}
