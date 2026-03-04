import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Server } from './entities/server.entity';
import { ServerMember } from './entities/server-member.entity';
import { ServerInvite } from './entities/server-invite.entity';
import { Channel } from '../channels/entities/channel.entity';
import { ChannelMember } from '../channels/entities/channel-member.entity';
import { ChannelOverride } from '../channels/entities/channel-override.entity';
import { Role } from './entities/role.entity';
import { ServersService } from './servers.service';
import { RolesService } from './roles.service';
import { ServersController } from './servers.controller';
import { RolesController } from './roles.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Server, ServerMember, ServerInvite, Channel, ChannelMember, ChannelOverride, Role])],
  providers: [ServersService, RolesService],
  controllers: [ServersController, RolesController],
  exports: [ServersService, RolesService],
})
export class ServersModule {}
