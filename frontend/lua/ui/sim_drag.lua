local D=require('ui.card_dimensions')
-- Dragging on the table, mixed into ui/simulator.lua's Simulator: reordering the held card
-- within its own hand or Bench row, and the drop zone under the pointer.
local Layout=require('ui.sim_layout')
local Simulator={}
local prefix=Layout.prefix
function Simulator:stadiumWell()
  local n=0
  for _,c in ipairs(self.cards) do if c.item.zone=='stadium' then n=n+1 end end
  return Layout.stadiumWell(self.L.zones.stadium,n)
end
function Simulator:rowCards(card)
  local row={}
  for _,c in ipairs(self.cards) do
    if c.item.owner==card.item.owner and c.item.zone==card.item.zone then row[#row+1]=c end
  end
  table.sort(row,function(a,b) return a.item.displayIndex<b.item.displayIndex end)
  return row
end
function Simulator:alignRow(row)
  if #row==0 then return end
  local kind=row[1].item.zone
  local zone=self.L.zones[prefix(row[1].item.owner)..kind]
  local items={}
  for i,c in ipairs(row) do c.item.displayIndex=i-1;items[i]=c.item end
  local positions=kind=='bench' and Layout.benchPositions(zone,items)
  for i,c in ipairs(row) do
    local x,y,r
    if kind=='hand' then x,y,r=Layout.hand(zone,#row,i-1)
    else x,y,r=positions[c.item.index],zone.y,0 end
    c.homeX,c.homeY,c.baseY,c.baseRotation=x,y,y,r
    c.motion.T.r=r+(c.statusRotation or 0)
    c.fan=kind=='hand' and (i-1-(#row-1)/2)/#row or nil
  end
  self:sortRows()
end
function Simulator:overOwnRow(card,x,y)
  local item=card.item
  if item.owner~='you' or item.hidden then return false end
  -- Classify the held card's centre, not the grabbed edge. Highlighted cards
  -- lift above the row, so their top edge can overlap a playable board zone.
  if self.drag and self.drag.card==card then x,y=x-self.drag.dx,y-self.drag.dy end
  if item.zone=='hand' then
    local zone=self.L.zones.you_hand
    return x>=self.L.table.x and x<=self.boardW and y>=zone.y-D.HALF_H*zone.scale-18 and y<=self.boardH+30
  elseif item.zone=='bench' then
    local well=self.L.zones.you_bench.well
    return x>=well.x-30 and x<=well.x+well.w+30 and y>=well.y-12 and y<=well.y+well.h+12
  end
  return false
end
function Simulator:updateReorder(x,y)
  local d=self.drag
  if not d.originalRow then return end
  if not self:overOwnRow(d.card,x,y) then
    if d.reordering then self:alignRow(d.originalRow);d.reordering=false end
    return
  end
  d.reordering=true
  local row=self:rowCards(d.card)
  local at=d.card.item.displayIndex+1
  local center=x-d.dx
  -- CardArea:align_cards sorts by target centres, not the trailing visible
  -- positions: neighbors move aside as soon as the held card crosses them.
  while at>1 and center<row[at-1].homeX do row[at],row[at-1]=row[at-1],row[at];at=at-1 end
  while at<#row and center>row[at+1].homeX do row[at],row[at+1]=row[at+1],row[at];at=at+1 end
  self:alignRow(row)
end
-- The Benched Pokémon under x, else the nearest: a Bench is drawn in display order with gaps, so
-- a slot from Layout.benchIndex is not an engine index.
function Simulator:nearestBenched(owner,x,y)
  local best,dist
  for _,c in ipairs(self.cards) do
    if c.item.owner==owner and c.item.zone=='bench' then
      if c:hit(x,y) then return c end
      local d=math.abs(c.homeX-x)
      if not dist or d<dist then best,dist=c,d end
    end
  end
  return best
end
function Simulator:landsOnPokemon(item)
  return self:attaching() or item.category=='Energy' or (item.category=='Trainer' and item.trainerType~='Item' and item.trainerType~='Supporter' and item.trainerType~='Stadium')
    or (item.category=='Pokemon' and item.stage~='' and item.stage~='Basic')
end
function Simulator:dropOccupant(z)
  if z.card then return z.card end
  local owner=(z.zone=='active' and 'you') or (z.zone=='oppActive' and 'opponent')
  if not owner then return nil end
  for _,c in ipairs(self.cards) do if c.item.owner==owner and c.item.zone=='active' then return c end end
end
function Simulator:canEvolve(item,target)
  for _,a in ipairs(self.cardActions[item.id] or {}) do
    if a.group=='evolve' and a.targetUid==target.item.id and not a.disabled then return true end
  end
  return false
end
-- The Pokémon a drop in zone z lands on, and whether the drop is refused outright (no outline,
-- nothing sent): only a Stadium lands on the Stadium slot and only an Item or Supporter on the
-- board, and a Pokémon from the hand onto an occupied spot lands only as a legal evolution (a
-- Basic onto the Bench still benches).
function Simulator:dropOnto(z,item)
  if z.zone=='retreat' then return z.card,false end
  if z.zone=='stadium' then return nil,item.trainerType~='Stadium' end
  if z.zone=='playmat' then return nil,not (item.category=='Trainer' and (item.trainerType=='Item' or item.trainerType=='Supporter')) end
  if item.category=='Pokemon' and item.zone=='hand' and not self:attaching() then
    local evolution=item.stage~='' and item.stage~='Basic'
    if not evolution and z.zone~='active' then return nil,false end
    local t=self:dropOccupant(z)
    if not t then return nil,false end
    if self:canEvolve(item,t) then return t,false end
    return nil,true
  end
  if not self:landsOnPokemon(item) then return nil,false end
  return self:dropOccupant(z),false
end
function Simulator:dropZoneAt(x,y,card)
  local L=self.L;local item=card.item
  local Z=L.zones
  if self:overOwnRow(card,x,y) then return {zone='reorder',index=item.displayIndex} end
  if not item.draggable then return nil end
  if item.zone=='hand' then
    -- An attach or a move may land on the opponent's Pokémon too.
    if self:attaching() then
      if Layout.inside(Z.opp_active.well,x,y) then return {zone='oppActive',index=0,well=Z.opp_active.well} end
      for _,side in ipairs({{'opponent','oppBench',Z.opp_bench.well},{'you','bench',Z.you_bench.well}}) do
        if Layout.inside(side[3],x,y) then
          local onto=self:nearestBenched(side[1],x,y)
          return {zone=side[2],index=onto and onto.item.index or -1,well=side[3],card=onto}
        end
      end
    end
    if item.category=='Trainer' and (item.trainerType=='Item' or item.trainerType=='Supporter') then
      for _,zone in ipairs({Z.you_bench,Z.opp_bench}) do
        if Layout.inside(zone.well,x,y) then return {zone='playmat',index=0,well=zone.well} end
      end
    end
    if Layout.inside(Z.you_active.well,x,y) then return {zone='active',index=0,well=Z.you_active.well} end
    if Layout.inside(Z.you_bench.well,x,y) then
      local count=0;local onto
      for _,c in ipairs(self.cards) do if c.item.owner=='you' and c.item.zone=='bench' then count=count+1;if c~=card and c:hit(x,y) then onto=c end end end
      -- A card that lands on a Pokémon keeps the nearest one across the gaps between Benched cards.
      if not onto and self:landsOnPokemon(item) then onto=self:nearestBenched('you',x,y) end
      local index=onto and onto.item.index or Layout.benchIndex(Z.you_bench,count,x)
      return {zone='bench',index=index,well=Z.you_bench.well,card=onto}
    end
    local stadium=self:stadiumWell()
    if Layout.inside(stadium,x,y) then return {zone='stadium',index=0,well=stadium} end
    if Layout.inside(Z.played.well,x,y) then return {zone='playmat',index=0,well=Z.played.well} end
    if Layout.inside(Z.playmat.well,x,y) or Layout.inside(Z.opp_active.well,x,y) then return {zone='playmat',index=0,well=Z.playmat.well} end
  elseif item.zone=='bench' then
    if Layout.inside(Z.you_bench.well,x,y) then
      local count=0;for _,c in ipairs(self.cards) do if c.item.owner=='you' and c.item.zone=='bench' then count=count+1 end end
      return {zone='bench',index=math.min(count-1,Layout.benchIndex(Z.you_bench,count,x)),well=Z.you_bench.well}
    end
    -- A Benched Pokémon dropped on the Active spot swaps in: the Active
    -- retreats to this one, paying its cost from the attached Energy.
    if Layout.inside(Z.you_active.well,x,y) then return {zone='retreat',index=item.index,well=Z.you_active.well} end
  elseif item.zone=='active' then
    for _,c in ipairs(self.cards) do if c.item.owner=='you' and c.item.zone=='bench' and c:hit(x,y) then return {zone='retreat',index=c.item.index,well=Z.you_bench.well,card=c} end end
    if Layout.inside(Z.you_bench.well,x,y) then return {zone='retreat',index=-1,well=Z.you_bench.well} end
  end
  return nil
end
return Simulator
