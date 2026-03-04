import React, { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../services/api';
import { useApp } from '../contexts/AppContext';
import {
  Server, ServerMember, Role, ChannelOverride,
  P, PERMISSION_GROUPS, ROLE_COLORS,
  permFromStr, permToStr, hasPerm, computePerms,
} from '../types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import {
  Loader2, X, Shield, Users, Settings, Trash2, Plus, Check, Search,
  MoreVertical, Ban, UserX, GripVertical, Crown, ChevronDown, Camera,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';

interface Props {
  open: boolean;
  onClose: () => void;
  serverId: string;
  isAdmin?: boolean;
}

type RoleSubTab = 'display' | 'permissions' | 'members';

const ServerSettingsDialog: React.FC<Props> = ({ open, onClose, serverId, isAdmin = false }) => {
  const { state, loadServers } = useApp();
  const [activeTab, setActiveTab] = useState<'overview' | 'roles' | 'members'>('overview');
  const [loading, setLoading] = useState(false);
  const [server, setServer] = useState<Server | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [members, setMembers] = useState<ServerMember[]>([]);

  // Roles state
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [roleSubTab, setRoleSubTab] = useState<RoleSubTab>('display');
  const [roleName, setRoleName] = useState('');
  const [roleColor, setRoleColor] = useState('#99aab5');
  const [rolePerms, setRolePerms] = useState(0n);
  const [roleHoist, setRoleHoist] = useState(false);
  const [roleMentionable, setRoleMentionable] = useState(false);
  const [roleMembers, setRoleMembers] = useState<ServerMember[]>([]);
  const [dirty, setDirty] = useState(false);

  // Members state
  const [memberSearch, setMemberSearch] = useState('');

  // Overview state
  const [editName, setEditName] = useState('');
  const [editIconUrl, setEditIconUrl] = useState('');
  const [overviewSaving, setOverviewSaving] = useState(false);
  const [iconUploading, setIconUploading] = useState(false);
  const iconInputRef = useRef<HTMLInputElement>(null);

  // Drag state for role reorder
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  useEffect(() => {
    if (open && serverId) loadData();
  }, [open, serverId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const s = state.servers.find(s => s.id === serverId);
      setServer(s || null);
      if (s) { setEditName(s.name); setEditIconUrl(s.iconUrl || ''); }
      const [r, m] = await Promise.all([
        api.getRoles(serverId).catch(() => [] as Role[]),
        api.getServerMembers(serverId).catch(() => [] as ServerMember[]),
      ]);
      setRoles(r);
      setMembers(m);
    } catch (e) {
      console.error('Failed to load server settings:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleIconUpload = async (file: File) => {
    setIconUploading(true);
    try {
      const result = await api.uploadImage(file, 'servers');
      setEditIconUrl(result.url);
    } catch (err) {
      console.error('Failed to upload icon:', err);
    } finally {
      setIconUploading(false);
    }
  };

  const handleOverviewSave = async () => {
    if (!server) return;
    setOverviewSaving(true);
    try {
      const updated = await api.updateServer(server.id, {
        name: editName.trim() || server.name,
        iconUrl: editIconUrl || undefined,
      });
      setServer(updated);
      await loadServers();
    } catch (err) {
      console.error('Failed to update server:', err);
    } finally {
      setOverviewSaving(false);
    }
  };

  const overviewDirty = server ? (editName.trim() !== server.name || (editIconUrl || '') !== (server.iconUrl || '')) : false;

  const selectRole = useCallback(async (role: Role) => {
    setSelectedRole(role);
    setRoleName(role.name);
    setRoleColor(role.color);
    setRolePerms(permFromStr(role.permissions));
    setRoleHoist(!!role.hoist);
    setRoleMentionable(!!role.mentionable);
    setDirty(false);
    // load role members
    try {
      const rm = await api.getRoleMembers(serverId, role.id);
      setRoleMembers(rm);
    } catch { setRoleMembers([]); }
  }, [serverId]);

  const handleCreateRole = async () => {
    try {
      const newRole = await api.createRole(serverId, { name: 'New Role', color: '#99aab5', permissions: '0' });
      const updated = await api.getRoles(serverId);
      setRoles(updated);
      selectRole(newRole);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveRole = async () => {
    if (!selectedRole) return;
    try {
      const updated = await api.updateRole(serverId, selectedRole.id, {
        name: roleName,
        color: roleColor,
        permissions: permToStr(rolePerms),
        hoist: roleHoist,
        mentionable: roleMentionable,
      });
      setRoles(roles.map(r => r.id === updated.id ? updated : r));
      setSelectedRole(updated);
      setDirty(false);
      // Reload servers to propagate role changes
      loadServers();
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteRole = async (roleId: string) => {
    if (!confirm('Are you sure you want to delete this role? Members will lose it.')) return;
    try {
      await api.deleteRole(serverId, roleId);
      setRoles(roles.filter(r => r.id !== roleId));
      if (selectedRole?.id === roleId) { setSelectedRole(null); setDirty(false); }
      loadServers();
    } catch (e) {
      console.error(e);
    }
  };

  const togglePerm = (flag: bigint) => {
    setRolePerms(prev => (prev & flag) !== 0n ? prev & ~flag : prev | flag);
    setDirty(true);
  };

  const handleKickMember = async (memberId: string) => {
    if (!confirm('Kick this member?')) return;
    try {
      await api.kickMember(serverId, memberId);
      setMembers(members.filter(m => m.id !== memberId));
    } catch (e) { console.error(e); }
  };

  const handleBanMember = async (memberId: string) => {
    if (!confirm('Ban this member? They will not be able to rejoin.')) return;
    try {
      await api.banMember(serverId, memberId);
      setMembers(members.filter(m => m.id !== memberId));
    } catch (e) { console.error(e); }
  };

  const handleToggleRoleForMember = async (memberId: string, roleId: string, hasRole: boolean) => {
    try {
      if (hasRole) {
        await api.removeRole(serverId, roleId, memberId);
      } else {
        await api.assignRole(serverId, roleId, memberId);
      }
      const m = await api.getServerMembers(serverId);
      setMembers(m);
      // Refresh role members if we're viewing a role
      if (selectedRole) {
        const rm = await api.getRoleMembers(serverId, selectedRole.id);
        setRoleMembers(rm);
      }
    } catch (e) { console.error(e); }
  };

  // Drag & drop reorder
  const handleDragStart = (idx: number) => setDragIdx(idx);
  const handleDragOver = (e: React.DragEvent, idx: number) => { e.preventDefault(); setDragOverIdx(idx); };
  const handleDrop = async (idx: number) => {
    if (dragIdx === null || dragIdx === idx) { setDragIdx(null); setDragOverIdx(null); return; }
    const reordered = [...roles];
    const [moved] = reordered.splice(dragIdx, 1);
    reordered.splice(idx, 0, moved);
    setRoles(reordered);
    setDragIdx(null);
    setDragOverIdx(null);
    try {
      const updated = await api.reorderRoles(serverId, reordered.map(r => r.id));
      setRoles(updated);
    } catch (e) { console.error(e); }
  };

  if (!open) return null;

  const nonDefaultRoles = roles.filter(r => !r.isDefault);
  const everyoneRole = roles.find(r => r.isDefault);
  const isOwner = state.user?.id === server?.ownerId;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-4xl h-[85vh] bg-card rounded-xl shadow-2xl flex overflow-hidden ring-1 ring-border animate-in zoom-in-95 duration-200">

        {/* Sidebar */}
        <div className="w-60 bg-muted/30 border-r border-border flex flex-col p-3">
          <div className="px-3 py-2 mb-2">
            <h2 className="font-bold text-xs uppercase text-muted-foreground tracking-wider mb-4">Server Settings</h2>
            <div className="space-y-1">
              <button onClick={() => setActiveTab('overview')} className={cn(
                "w-full text-left px-3 py-1.5 rounded-md text-sm font-medium transition-colors",
                activeTab === 'overview' ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
              )}>Overview</button>
              {isAdmin && (
                <button onClick={() => setActiveTab('roles')} className={cn(
                  "w-full text-left px-3 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center justify-between",
                  activeTab === 'roles' ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                )}>Roles <Shield className="size-3.5 opacity-70" /></button>
              )}
              <button onClick={() => { setActiveTab('members'); loadData(); }} className={cn(
                "w-full text-left px-3 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center justify-between",
                activeTab === 'members' ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
              )}>Members <Users className="size-3.5 opacity-70" /></button>
            </div>
          </div>
          <div className="mt-auto p-3">
            <Button variant="ghost" className="w-full justify-start gap-2 text-muted-foreground" onClick={onClose}>
              <X className="size-4" /> Close
            </Button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 flex flex-col bg-card min-w-0">

          {/* ═══ Overview Tab ═══ */}
          {activeTab === 'overview' && (
            <div className="p-8 max-w-2xl">
              <h2 className="text-2xl font-bold mb-6">Server Overview</h2>
              <div className="space-y-6">
                <div className="flex items-center gap-6">
                  <div className="relative group">
                    {editIconUrl ? (
                      <img src={editIconUrl} alt="" className="size-24 rounded-full object-cover" />
                    ) : (
                      <div className="size-24 rounded-full bg-primary/10 flex items-center justify-center text-2xl font-bold text-primary">
                        {server?.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => iconInputRef.current?.click()}
                      disabled={iconUploading}
                      className="absolute inset-0 rounded-full bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white cursor-pointer"
                    >
                      {iconUploading ? <Loader2 className="size-5 animate-spin" /> : <Camera className="size-5" />}
                    </button>
                    <input
                      ref={iconInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) handleIconUpload(f); e.target.value = ''; }}
                    />
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">We recommend an image of at least 512x512 for the server.</p>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => iconInputRef.current?.click()} disabled={iconUploading}>
                        {iconUploading ? <Loader2 className="size-3.5 animate-spin mr-1.5" /> : null}
                        Upload Image
                      </Button>
                      {editIconUrl && (
                        <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setEditIconUrl('')}>
                          Remove
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Server Name</Label>
                  <Input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    maxLength={80}
                  />
                </div>
                {overviewDirty && (
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                    <Button variant="ghost" size="sm" onClick={() => { setEditName(server?.name || ''); setEditIconUrl(server?.iconUrl || ''); }}>
                      Reset
                    </Button>
                    <Button size="sm" onClick={handleOverviewSave} disabled={overviewSaving || !editName.trim()}>
                      {overviewSaving ? <Loader2 className="size-4 animate-spin mr-1.5" /> : null}
                      Save Changes
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ Roles Tab ═══ */}
          {activeTab === 'roles' && (
            <div className="flex h-full">
              {/* Role sidebar list */}
              <div className="w-64 border-r border-border p-4 flex flex-col bg-muted/10">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-sm">Roles — {roles.length}</h3>
                  <Button size="icon" variant="ghost" className="size-6" onClick={handleCreateRole}>
                    <Plus className="size-4" />
                  </Button>
                </div>
                <ScrollArea className="flex-1">
                  <div className="space-y-0.5 pr-2">
                    {/* Non-default roles (draggable) */}
                    {nonDefaultRoles.map((role, idx) => (
                      <button
                        key={role.id}
                        draggable
                        onDragStart={() => handleDragStart(idx)}
                        onDragOver={(e) => handleDragOver(e, idx)}
                        onDrop={() => handleDrop(idx)}
                        onDragEnd={() => { setDragIdx(null); setDragOverIdx(null); }}
                        onClick={() => selectRole(role)}
                        className={cn(
                          "w-full text-left px-2 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-2 group",
                          selectedRole?.id === role.id ? "bg-accent text-accent-foreground" : "hover:bg-accent/50",
                          dragOverIdx === idx && "ring-2 ring-primary/50",
                        )}
                      >
                        <GripVertical className="size-3 opacity-0 group-hover:opacity-40 shrink-0 cursor-grab" />
                        <div className="size-3 rounded-full shrink-0" style={{ backgroundColor: role.color }} />
                        <span className="flex-1 truncate">{role.name}</span>
                      </button>
                    ))}

                    {/* @everyone role */}
                    {everyoneRole && (
                      <>
                        <Separator className="my-2" />
                        <button
                          onClick={() => selectRole(everyoneRole)}
                          className={cn(
                            "w-full text-left px-2 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-2",
                            selectedRole?.id === everyoneRole.id ? "bg-accent text-accent-foreground" : "hover:bg-accent/50",
                          )}
                        >
                          <div className="size-3" />
                          <div className="size-3 rounded-full bg-muted-foreground/50" />
                          <span className="flex-1 truncate">@everyone</span>
                        </button>
                      </>
                    )}
                  </div>
                </ScrollArea>
              </div>

              {/* Role editor pane */}
              <div className="flex-1 flex flex-col bg-card overflow-hidden">
                {selectedRole ? (
                  <>
                    {/* Sub-tabs */}
                    <div className="border-b border-border px-6 pt-4 flex gap-4">
                      {(['display', 'permissions', 'members'] as RoleSubTab[]).map(tab => (
                        <button
                          key={tab}
                          onClick={() => setRoleSubTab(tab)}
                          className={cn(
                            "pb-3 text-sm font-medium capitalize border-b-2 transition-colors",
                            roleSubTab === tab
                              ? "border-primary text-foreground"
                              : "border-transparent text-muted-foreground hover:text-foreground"
                          )}
                        >{tab === 'members' ? 'Manage Members' : tab}</button>
                      ))}
                      {!selectedRole.isDefault && (
                        <button
                          onClick={() => handleDeleteRole(selectedRole.id)}
                          className="ml-auto pb-3 text-sm font-medium text-destructive hover:text-destructive/80"
                        >Delete Role</button>
                      )}
                    </div>

                    <div className="flex-1 overflow-y-auto p-6">
                      {/* ── Display sub-tab ── */}
                      {roleSubTab === 'display' && (
                        <div className="max-w-xl space-y-6">
                          {!selectedRole.isDefault && (
                            <div className="space-y-2">
                              <Label>Role Name</Label>
                              <Input value={roleName} onChange={e => { setRoleName(e.target.value); setDirty(true); }} />
                            </div>
                          )}
                          {selectedRole.isDefault && (
                            <p className="text-sm text-muted-foreground">The @everyone role applies to all server members. You can only edit its permissions.</p>
                          )}

                          <div className="space-y-2">
                            <Label>Role Color</Label>
                            <div className="flex flex-wrap gap-2 items-center">
                              <input
                                type="color"
                                value={roleColor}
                                onChange={(e) => { setRoleColor(e.target.value); setDirty(true); }}
                                className="size-8 rounded cursor-pointer border border-border p-0.5"
                              />
                              {ROLE_COLORS.map(c => (
                                <button
                                  key={c}
                                  onClick={() => { setRoleColor(c); setDirty(true); }}
                                  className={cn(
                                    "size-8 rounded transition-transform hover:scale-110 border-2",
                                    roleColor === c ? "border-foreground" : "border-transparent"
                                  )}
                                  style={{ backgroundColor: c }}
                                />
                              ))}
                            </div>
                          </div>

                          {!selectedRole.isDefault && (
                            <>
                              <Separator />
                              <div className="flex items-center justify-between">
                                <div>
                                  <Label>Display role members separately</Label>
                                  <p className="text-xs text-muted-foreground">Show members with this role in their own group in the member list.</p>
                                </div>
                                <input
                                  type="checkbox"
                                  checked={roleHoist}
                                  onChange={() => { setRoleHoist(!roleHoist); setDirty(true); }}
                                  className="size-5 accent-primary cursor-pointer"
                                />
                              </div>
                              <div className="flex items-center justify-between">
                                <div>
                                  <Label>Allow anyone to @mention this role</Label>
                                  <p className="text-xs text-muted-foreground">Members can mention this role using @{roleName}.</p>
                                </div>
                                <input
                                  type="checkbox"
                                  checked={roleMentionable}
                                  onChange={() => { setRoleMentionable(!roleMentionable); setDirty(true); }}
                                  className="size-5 accent-primary cursor-pointer"
                                />
                              </div>
                            </>
                          )}
                        </div>
                      )}

                      {/* ── Permissions sub-tab ── */}
                      {roleSubTab === 'permissions' && (
                        <div className="max-w-xl space-y-6">
                          {PERMISSION_GROUPS.map(group => (
                            <div key={group.name}>
                              <h3 className="text-xs font-bold uppercase text-muted-foreground tracking-wider mb-3">{group.name}</h3>
                              <div className="space-y-2">
                                {group.permissions.map(perm => {
                                  const isOn = (rolePerms & perm.flag) !== 0n;
                                  const isDanger = perm.key === 'ADMINISTRATOR';
                                  return (
                                    <div key={perm.key} className="flex items-center justify-between p-3 rounded-lg border border-border bg-card hover:bg-accent/30 transition-colors">
                                      <div className="space-y-0.5 flex-1 mr-3">
                                        <Label className={cn(isDanger && "text-destructive font-bold")}>{perm.label}</Label>
                                        <p className="text-xs text-muted-foreground">{perm.description}</p>
                                      </div>
                                      <button
                                        onClick={() => togglePerm(perm.flag)}
                                        className={cn(
                                          "w-11 h-6 rounded-full transition-colors relative shrink-0",
                                          isOn ? (isDanger ? "bg-destructive" : "bg-primary") : "bg-muted-foreground/30"
                                        )}
                                      >
                                        <div className={cn(
                                          "size-5 rounded-full bg-white shadow absolute top-0.5 transition-transform",
                                          isOn ? "translate-x-5.5" : "translate-x-0.5"
                                        )} />
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* ── Manage Members sub-tab ── */}
                      {roleSubTab === 'members' && (
                        <div className="max-w-xl space-y-4">
                          <div className="flex items-center justify-between">
                            <h3 className="font-semibold text-sm">Members with this role — {roleMembers.length}</h3>
                          </div>

                          {selectedRole.isDefault ? (
                            <p className="text-sm text-muted-foreground">All server members have the @everyone role by default.</p>
                          ) : (
                            <>
                              <div className="space-y-1">
                                {/* Add member dropdown */}
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="outline" size="sm" className="gap-1">
                                      <Plus className="size-3.5" /> Add Members
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent className="w-56 max-h-60 overflow-auto">
                                    {members
                                      .filter(m => !roleMembers.some(rm => rm.id === m.id))
                                      .map(m => (
                                        <DropdownMenuItem
                                          key={m.id}
                                          onClick={() => handleToggleRoleForMember(m.id, selectedRole.id, false)}
                                        >
                                          <div className="size-5 rounded-full flex items-center justify-center text-[10px] font-bold mr-2"
                                            style={{ backgroundColor: m.user?.avatarColor || '#6366f1', color: m.user?.textColor || '#fff' }}>
                                            {m.user?.avatarInitials || '?'}
                                          </div>
                                          {m.user?.name || m.user?.username}
                                        </DropdownMenuItem>
                                      ))}
                                    {members.filter(m => !roleMembers.some(rm => rm.id === m.id)).length === 0 && (
                                      <div className="px-2 py-1.5 text-xs text-muted-foreground">All members already have this role</div>
                                    )}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>

                              <div className="space-y-1">
                                {roleMembers.map(member => (
                                  <div key={member.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-accent/50 transition-colors group">
                                    <div className="flex items-center gap-3">
                                      <div className="size-8 rounded-full flex items-center justify-center font-bold text-xs"
                                        style={{ backgroundColor: member.user?.avatarColor || '#6366f1', color: member.user?.textColor || '#fff' }}>
                                        {member.user?.avatarInitials || '?'}
                                      </div>
                                      <div>
                                        <span className="font-semibold text-sm">{member.user?.name || member.user?.username || 'Unknown'}</span>
                                        <p className="text-[11px] text-muted-foreground">@{(member.user?.username || '').replace(/^@/, '')}</p>
                                      </div>
                                    </div>
                                    <Button
                                      variant="ghost" size="icon" className="size-7 opacity-0 group-hover:opacity-100 text-destructive"
                                      onClick={() => handleToggleRoleForMember(member.id, selectedRole.id, true)}
                                    >
                                      <X className="size-4" />
                                    </Button>
                                  </div>
                                ))}
                              </div>
                            </>
                          )}
                        </div>
                      )}
                      <div className="h-4" />
                    </div>

                    {/* Save bar */}
                    {dirty && (
                      <div className="p-4 border-t border-border flex items-center justify-between bg-accent/10 shrink-0 animate-in slide-in-from-bottom-2 duration-200">
                        <span className="text-sm text-muted-foreground">You have unsaved changes!</span>
                        <div className="flex gap-2">
                          <Button variant="ghost" onClick={() => selectedRole && selectRole(selectedRole)}>Reset</Button>
                          <Button onClick={handleSaveRole} disabled={!selectedRole.isDefault && !roleName.trim()}>Save Changes</Button>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex-1 flex items-center justify-center text-muted-foreground">
                    Select a role to edit, or create a new one
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ Members Tab ═══ */}
          {activeTab === 'members' && (
            <div className="flex flex-col h-full">
              <div className="p-4 border-b border-border flex items-center gap-4">
                <h2 className="text-lg font-bold">Members</h2>
                <span className="text-sm text-muted-foreground">{members.length} total</span>
                <div className="relative max-w-xs flex-1">
                  <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                  <Input className="pl-9 h-9" placeholder="Search members..." value={memberSearch} onChange={e => setMemberSearch(e.target.value)} />
                </div>
              </div>
              <ScrollArea className="flex-1 p-4">
                <div className="space-y-1">
                  {members
                    .filter(m => {
                      if (!m.user) return false;
                      const search = memberSearch.toLowerCase();
                      return (m.user.username || '').toLowerCase().includes(search) || (m.user.name || '').toLowerCase().includes(search);
                    })
                    .map(member => {
                      const highestRole = member.roles?.filter(r => !r.isDefault).sort((a, b) => b.position - a.position)[0];
                      return (
                        <div key={member.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-accent/50 transition-colors group">
                          <div className="flex items-center gap-3">
                            <div className="size-8 rounded-full flex items-center justify-center font-bold text-xs"
                              style={{ backgroundColor: member.user?.avatarColor || '#6366f1', color: member.user?.textColor || '#fff' }}>
                              {member.user?.avatarInitials || '?'}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-sm" style={highestRole ? { color: highestRole.color } : undefined}>
                                  {member.user?.name || member.user?.username || 'Unknown'}
                                </span>
                                {member.userId === server?.ownerId && <Crown className="size-3 text-yellow-500" />}
                              </div>
                              <p className="text-[11px] text-muted-foreground">{member.user?.username ? `@${member.user.username.replace(/^@/, '')}` : ''}</p>
                              <div className="flex gap-1 mt-0.5 flex-wrap">
                                {member.roles?.filter(r => !r.isDefault).sort((a, b) => b.position - a.position).map(r => (
                                  <span key={r.id} className="text-[10px] px-1.5 py-0 rounded-full font-medium border"
                                    style={{ backgroundColor: `${r.color}15`, color: r.color, borderColor: `${r.color}40` }}>
                                    {r.name}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>

                          {isAdmin && (member.userId !== server?.ownerId || member.userId === state.user?.id) && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="size-8 opacity-0 group-hover:opacity-100">
                                  <MoreVertical className="size-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Roles</div>
                                <DropdownMenuSeparator />
                                {nonDefaultRoles.map(role => {
                                  const hasRole = member.roles?.some(r => r.id === role.id);
                                  return (
                                    <DropdownMenuItem key={role.id}
                                      onClick={() => handleToggleRoleForMember(member.id, role.id, !!hasRole)}
                                      style={{ color: role.color }} className="gap-2">
                                      <div className={cn("size-4 border rounded flex items-center justify-center", hasRole && "bg-primary border-primary")}>
                                        {hasRole && <Check className="size-3 text-primary-foreground" />}
                                      </div>
                                      {role.name}
                                    </DropdownMenuItem>
                                  );
                                })}
                                {member.userId !== server?.ownerId && (
                                  <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem className="text-destructive" onClick={() => handleKickMember(member.id)}>
                                      <UserX className="size-4 mr-2" /> Kick Member
                                    </DropdownMenuItem>
                                    <DropdownMenuItem className="text-destructive" onClick={() => handleBanMember(member.id)}>
                                      <Ban className="size-4 mr-2" /> Ban Member
                                    </DropdownMenuItem>
                                  </>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </div>
                      );
                    })}
                </div>
              </ScrollArea>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ServerSettingsDialog;
