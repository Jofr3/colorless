local D=require('ui.card_dimensions')
-- The table's drawing, mixed into ui/simulator.lua's Simulator: card faces for the card
-- canvases, then each frame's wells, piles, Prizes, cards with their attached cards and badges,
-- the HUD, controls, attached and hover popups, the away banner, juice and overlays.
local T=require('ui.theme')
local Button=require('ui.button')
local Card=require('ui.card')
local CardFrame=require('ui.card_frame')
local CardBack=require('ui.card_back')
local Codec=require('ui.codec')
local Modal=require('ui.modal')
local Dyna=require('ui.dynatext')
local Energy=require('ui.energy')
local Popup=require('ui.popup')
local Shared=require('ui.sim_shared')
local popupOffset,clears=Shared.popupOffset,Shared.clears
local Display=require('ui.display')
local Size=require('ui.interface_size')
local Simulator={}
local g=love.graphics
-- Card faces: the scan when the browser cache has it, otherwise a pixel
-- placeholder in the card's type colour; hidden cards use the Balatro back.
function Simulator:drawBack(owner,w,h)
  local seat=self.viewerSeat
  if owner=='opponent' then seat=seat=='p1' and 'p2' or 'p1' end
  CardBack.draw(seat=='p1' and 'blue' or 'red',w,h)
end
function Simulator:face(item,w,h)
  if item.hidden or item.cardId=='' or item.cardId=='hidden' then self:drawBack(item.owner,w,h);return end
  CardFrame.draw(w,h,function(aw,ah) self:artwork(item,aw,ah) end,
    CardFrame.border(Card.scanPath(self.art,item,item.cardId),T.ink))
end
function Simulator:artwork(item,w,h)
  if CardFrame.scan(Card.scanPath(self.art,item,item.cardId),w,h) then return end
  local info=self.info[item.cardId] or {}
  local types=Energy.split(info.types)
  local colour=info.category=='Trainer' and (Popup.badgeColours[info.trainerType or ''] or T.blue) or Energy.colour(types[1] or 'Colorless')
  T.box(0,0,w,h,T.ink,5);T.box(2,2,w-4,h-4,T.paper,4)
  T.box(7,7,w-14,h-14,colour,3);T.box(10,10,w-20,h-20,T.paper,3)
  T.box(10,10,w-20,30,colour,3)
  local name=item.name or ''
  local size=16
  while size>9 and T.font(size):getWidth(name)>w-26 do size=size-1 end
  T.text(name,size,12,14,w-24,T.white)
  if info.category=='Pokemon' then
    if (info.hp or '')~='' then T.text(info.hp..' HP',14,12,44,w-24,T.ink,'right') end
    Energy.pip(w/2,h/2+6,24,types[1] or 'Colorless')
    local st=tostring(info.stage or '')
    if st~='' then T.text(Popup.STAGES[st] or st,13,12,h-34,w-24,T.ink) end
  elseif info.category=='Energy' then
    Energy.pip(w/2,h/2+6,30,types[1] or 'Special')
  else
    T.text((info.trainerType or 'Trainer'):upper(),13,12,h/2-2,w-24,colour)
  end
  g.setColor(colour[1],colour[2],colour[3],0.12)
  for x=16,w-20,8 do for y=48,h-44,8 do g.rectangle('fill',x,y,2,2) end end
end
-- CardArea area_uibox (cardarea.lua): black at 10% opacity, r=0.1.
local function well(x,y,w,h)
  Button.panel(x,y,w,h,{0,0,0,0.1},1.2)
end
-- Badge text by status field, e.g. 'burned,asleep' -> 'Burned Asleep'.
local statusLabels={}
function Simulator:drawBadges(c,rw)
  local item=c.item
  if item.hidden or not (item.zone=='active' or item.zone=='bench') then return end
  local ch=D.H*c.baseScale*c.motion.VT.scale
  if item.status~='' then
    local label=statusLabels[item.status]
    if not label then
      local names={}
      for _,s in ipairs(Codec.list(item.status)) do names[#names+1]=s:sub(1,1):upper()..s:sub(2) end
      label=table.concat(names,' ');statusLabels[item.status]=label
    end
    local tw=Dyna.measure(label,0.26)+12
    Button.panel(c.x-tw/2,c.y-ch/2-20,tw,16,T.purple,1)
    Dyna.static(label,0.26,c.x-tw/2,c.y-ch/2-20,tw,16,T.white,{roomWidth=rw})
  end
end
-- Attached cards tuck behind the Pokémon sideways: Energy peeks out of the
-- right edge aligned to the bottom, Tools out of the left edge aligned to the
-- top, each further card a little less exposed, like a fanned stack.
local function attachedStack(self,list,side,c,cw,ch,s,aw,ah,peek,visit)
  local n=#list
  local step=math.min(18,(ch-aw-6)/math.max(n-1,1))
  -- The first card sits at the edge; each later one lands on top of it.
  for i=1,n do
    local tex=self.attached[list[i].id]
    if tex and tex.texture then
      local out=peek
      -- Rotated 90°: horizontal extent ah, vertical aw. Inset 3px from the
      -- Pokémon's edge so neither the card nor its shadow shows past it.
      local x=c.x+side*(cw/2+out-ah/2)
      local y=side>0 and c.y+ch/2-aw/2-3-(i-1)*step or c.y-ch/2+aw/2+3+(i-1)*step
      -- The card's top (name banner) faces outward, as on a real table.
      local angle=side>0 and math.pi/2 or -math.pi/2
      visit(tex,x,y,s,angle,side)
    end
  end
end
function Simulator:eachAttached(c,visit)
  local item=c.item
  if item.hidden or not (item.zone=='active' or item.zone=='bench') then return end
  local scale=c.baseScale*c.motion.VT.scale
  local cw,ch=D.W*scale,D.H*scale
  local s=scale*0.9
  local aw,ah=D.W*s,D.H*s -- the attached card's own width/height
  local peek=item.zone=='bench' and 26 or 36
  -- Stacks climb the edge: each further Energy sits 18px higher (Tools 18px
  -- lower), all peeking out by the same amount, like cards slid under a
  -- Pokémon one after another.
  if item.energyCards then attachedStack(self,item.energyCards,1,c,cw,ch,s,aw,ah,peek,visit) end
  if item.toolCards then attachedStack(self,item.toolCards,-1,c,cw,ch,s,aw,ah,peek,visit) end
end
local function drawAttachedCard(tex,x,y,scale,angle,side)
  local res=tex.resolution or 1
  local sx=scale/res
  g.setColor(0,0,0,0.3)
  g.draw(tex.texture,x+side*3,y+(side>0 and -1 or 3),angle,sx,sx,D.W*res/2,D.H*res/2)
  g.setColor(1,1,1,1)
  g.draw(tex.texture,x,y,angle,sx,sx,D.W*res/2,D.H*res/2)
end
function Simulator:drawAttached(c)
  self:eachAttached(c,drawAttachedCard)
end
-- The Pokémon a drag would land on, outlined in place of its well: an Energy, Tool or evolution
-- onto a Pokémon, any attach-stage drop, or the Active retreating onto a Benched Pokémon.
function Simulator:dropTargetCard()
  local z,d=self.dropZone,self.drag
  if not z or not d or not d.moved then return nil end
  return (self:dropOnto(z,d.card.item))
end
-- A Prize turning over in its slot: the side it leaves narrows to nothing, then the side it shows
-- widens back, over PRIZE_FLIP seconds.
local PRIZE_FLIP=0.3
function Simulator:startPrizeFlip(owner,slot,faceUp,card)
  local key=owner..':'..slot
  local was=self.prizeFlips[key]
  if was and was.card then was.card.texture:release() end
  self.prizeFlips[key]=not self.reduced and {start=self.time,faceUp=faceUp,card=card} or nil
  if card and self.reduced then card.texture:release() end
end
-- How far the flip at a slot has turned (0..1), or nil once it is over; ends the finished ones.
function Simulator:prizeFlip(owner,slot)
  local key=owner..':'..slot
  local f=self.prizeFlips and self.prizeFlips[key]
  if not f then return nil end
  local t=(self.time-f.start)/PRIZE_FLIP
  if t>=1 then
    if f.card then f.card.texture:release() end
    self.prizeFlips[key]=nil
    return nil
  end
  return math.max(0,t),f
end
function Simulator:drawCard(c,shaders,rw)
  if c.koHidden or c.koAnimating or c.drawAfterPromotion then return end
  if c.item.zone=='prize' then
    local t=self:prizeFlip(c.item.owner,c.item.index)
    -- Face up: the back shows first (drawPrizes), the face only in the second half.
    if t and t<0.5 then return end
    c.flipScale=t and (2*t-1) or nil
  end
  if c.item.zone=='prize' and self:koPrizeTaken(c.item.owner,c.item.index) then return end
  self:drawAttached(c)
  c:draw(shaders,self.time,self.mx or 0,self.my or 0,self.reduced,rw)
  -- Board choices (such as Boss's Orders) use candidate motion without a
  -- border. Keep outlines for local attachment choices and Prize selection.
  local hideOutline=self.targeting and (self.targeting.menu.kind=='board' or self.targeting.menu.kind=='attach' or self.targeting.menu.hideTargetOutline)
  if (self:isCandidate(c) and not hideOutline) or c==self.dropTarget then c:drawOutline(T.white,3) end
  self:drawBadges(c,rw)
end
function Simulator:drawPrizes(owner,rw,shaders)
  local L=self.L
  local z=L.zones[(owner=='you' and 'you' or 'opp')..'_prizes']
  local side=self.sides[owner] or {prizes=0}
  local faceUp={}
  for _,c in ipairs(self.cards) do if c.item.owner==owner and c.item.zone=='prize' then faceUp[c.item.index]=c;c.prizeSlot=c.item.index end end
  local w,h=D.W*z.scale,D.H*z.scale
  for i=0,side.prizes-1 do
    local px,py=self:prizePosition(owner,i)
    local t,flip=self:prizeFlip(owner,i)
    if flip and not flip.faceUp and t<0.5 and flip.card then
      -- Turning face down: the face narrows first, where the Prize was.
      local c=flip.card
      c.flipScale=1-2*t
      c:draw(shaders,self.time,self.mx or 0,self.my or 0,self.reduced,rw)
    end
    local backScale=flip and (flip.faceUp and (t<0.5 and 1-2*t or 0) or (t>=0.5 and 2*t-1 or 0)) or 1
    if (not faceUp[i] or (flip and flip.faceUp and t<0.5)) and not self:koPrizeTaken(owner,i) and backScale>0 then
      local p=self.prizeMotion and self.prizeMotion[owner..':'..i]
      g.push();g.translate(px,py)
      if p then g.rotate(p.motion.VT.r);g.scale(p.motion.VT.scale) end
      g.scale(backScale,1)
      g.translate(-w/2,-h/2)
      g.setColor(0,0,0,0.3);g.push();g.translate(0,3);self:drawBack(owner,w,h);g.pop()
      self:drawBack(owner,w,h)
      g.pop()
    end
  end
end
-- The hover popup's box over its card at `scale` times its size: centred on the card inside the
-- table, above it (below a card near the top edge or in the opponent's hand), on the board.
local function hoverPlace(self,c,w,h)
  local ch=D.H*c.baseScale*c.motion.VT.scale
  local below=c.y<0.8*165 or (c.item.owner=='opponent' and c.item.zone=='hand')
  local px=c.x-w/2
  px=math.max(self.L.table.x+4,math.min(self.boardW-w-4,px))
  local py=below and c.y+ch/2+10 or c.y-ch/2-(c.lift or 0)-h-10
  if py<4 then py=c.y+ch/2+10 end
  if py+h>self.boardH-4 then py=self.boardH-4-h end
  return px,py
end
-- Where the hover popup draws and how large (x, y, w, h, scale). Interface Size grows it as a whole
-- as far as it stays on the table, off its card and off every control it cleared at 100%.
function Simulator:hoverPopup()
  local c,box=self.popup,self.popupBox
  local x,y=hoverPlace(self,c,box.w,box.h)
  local base={x=x,y=y,w=box.w,h=box.h,scale=1}
  local factor=Display.tableText
  if factor==1 then return base end
  local hw,hh=c:halfExtents()
  local card={x=c.x-hw,y=c.y-hh,w=2*hw,h=2*hh}
  local function placed(k)
    local w,h=box.w*k,box.h*k
    local px,py=hoverPlace(self,c,w,h)
    return {x=px,y=py,w=w,h=h,scale=k}
  end
  local k=Size.grow(factor,function(k)
    local r=placed(k)
    return r.x>=self.L.table.x+4-1e-9 and r.x+r.w<=self.boardW-4+1e-9 and r.y>=4-1e-9 and r.y+r.h<=self.boardH-4+1e-9
      and (Size.overlaps(base,card) or not Size.overlaps(r,card)) and clears(self.controls,r,base)
  end)
  return k==1 and base or placed(k)
end
-- The away text's scale over the board centre: Interface Size's step as far as both lines stay
-- narrower than the table and cover no control they cleared at 100%.
function Simulator:awayScale()
  local factor=Display.tableText
  if factor==1 then return 1 end
  local a,L=self.away,self.L
  local function boxes(k)
    local out={}
    for _,line in ipairs({{a.title,-22},{a.detail,22}}) do
      local t=line[1]
      out[#out+1]={x=L.banner.x-t.W*k/2,y=L.banner.y+line[2]*k-t.H*k/2,w=t.W*k,h=t.H*k}
    end
    return out
  end
  local base=boxes(1)
  return Size.grow(factor,function(k)
    if math.max(a.title.W,a.detail.W)*k>L.table.w-40 then return false end
    local grown=boxes(k)
    return clears(self.controls,grown[1],base[1],base[2]) and clears(self.controls,grown[2],base[1],base[2])
  end)
end
function Simulator:draw(shaders)
  g.push();g.translate(self.ox,self.oy);g.scale(self.zoom)
  local L=self.L;local Z=L.zones;local rw=self.boardW
  if not L then g.pop();return end
  -- Wells (CardArea area_uibox: black 10%, r=0.1), unlabelled: the cards and
  -- the HUD counters say what each one is.
  for _,name in ipairs({'opp_bench','opp_prizes','opp_deck','opp_discard','stadium','opp_active','you_active','you_prizes','you_bench','you_deck','you_discard'}) do
    local z=Z[name]
    local w=name=='stadium' and self:stadiumWell() or z and z.well
    if w and not z.tiny then well(w.x,w.y,w.w,w.h) end
  end
  -- Items and Supporters play without a drop-target outline or glow.
  local dragged=self.drag and self.drag.card.item
  local trainerPlay=dragged and (dragged.trainerType=='Item' or dragged.trainerType=='Supporter')
  local sameSlot=dragged and self.dropZone and self.dropZone.zone==dragged.zone and self.dropZone.index==dragged.index
  local blocked=false
  if not sameSlot and self.drag and self.drag.moved and self.dropZone then self.dropTarget,blocked=self:dropOnto(self.dropZone,dragged) else self.dropTarget=nil end
  if self.drag and self.drag.moved and self.dropZone and self.dropZone.well and not trainerPlay and not sameSlot and not self.dropTarget and not blocked then
    local w=self.dropZone.well
    g.setLineWidth(2.5);Button.outline(w.x-2,w.y-2,w.w+4,w.h+4,T.white,1.2)
    g.setColor(1,1,1,0.08);Button.panel(w.x,w.y,w.w,w.h,{1,1,1,0.08},1.2)
  end
  for _,p in ipairs(self.piles) do p:draw() end
  self:drawPrizes('opponent',rw,shaders);self:drawPrizes('you',rw,shaders)
  for _,c in ipairs(self.ghosts) do
    c:draw(shaders,self.time,self.mx or 0,self.my or 0,self.reduced,rw)
    if c.disintegration then c.disintegration:draw(c) end
  end
  local hideHand=false
  local order={'opponent_hand','opponent_discard','opponent_bench','opponent_active','global_stadium','you_discard','you_bench','you_active','you_prize','opponent_prize','you_played','opponent_played','you_hand'}
  for _,zoneKey in ipairs(order) do
    for _,c in ipairs(self.cards) do
      if c.zoneKey==zoneKey and not c.dragging and c~=self.hoverCard and c~=self.highlight and not self:isCounterSelected(c) and not (zoneKey=='you_hand' and hideHand) then self:drawCard(c,shaders,rw) end
    end
  end
  for _,c in ipairs(self.cards) do
    if self:isCounterSelected(c) and c~=self.highlight and c~=self.hoverCard and not c.dragging then self:drawCard(c,shaders,rw) end
  end
  if self.highlight and self.highlight~=self.hoverCard and not self.highlight.dragging and not (hideHand and self.highlight.item.zone=='hand') then self:drawCard(self.highlight,shaders,rw) end
  if self.hoverCard and not self.hoverCard.dragging and not (hideHand and self.hoverCard.item.zone=='hand') then self:drawCard(self.hoverCard,shaders,rw) end
  if self.koPresentation then self.koPresentation:draw(shaders,rw) end
  if self.drag and self.drag.moved then
    -- Attached cards ride along under the dragged Pokémon.
    self:drawAttached(self.drag.card)
    self.drag.card:draw(shaders,self.time,self.mx,self.my,self.reduced,rw)
  end
  -- HUD.
  if self.editing then self:drawEditHints() end
  self.hud:draw(self,L,self.time,self.reduced,self.hover)
  if self.editing then self:drawEditColumn(shaders,rw) end
  -- Controls.
  if self.closingPopup then
    local p=self.closingPopup
    g.push();g.translate(0,popupOffset(p))
    Popup.frame(p.x,p.y,p.w,p.h)
    for _,b in ipairs(p.buttons) do Popup.action(b,false,false,rw) end
    g.pop()
  end
  if self.attachedPopup then
    local p=self.attachedPopup
    g.push();g.translate(0,popupOffset(p))
    Popup.frame(p.x,p.y,p.w,p.h)
    g.pop()
  end
  for i,b in ipairs(self.controls) do
    if not b.invisible then
      local active=not self.overlay and (self.hover==i or (self.hover==0 and not self.hoverCard and self.focus==i))
      local pressed=(self.pressed==i and self.hover==i) or (b.lastClicked and self.time<b.lastClicked+0.1)
      if b.attached then
        g.push();g.translate(0,popupOffset(self.attachedPopup))
        Popup.action(b,active,self.pressed==i and self.hover==i,rw)
        g.pop()
      elseif b.lines then
        local label=b.label;b.displayLabel=' '
        Button.draw(b,active and not b.disabled,pressed,self.focus==i,rw)
        b.displayLabel=nil;b.label=label
        local heights,total={},0
        for k,line in ipairs(b.lines) do
          local _,h=Dyna.measure(line,b.lineScales[k])
          heights[k]=h;total=total+h
        end
        local textY=b.y+(b.h-total)/2
        for k,line in ipairs(b.lines) do
          Dyna.static(line,b.lineScales[k],b.x+(b.w-b.lineWidth)/2,textY,b.lineWidth,heights[k],T.white,{roomWidth=rw,fit=true})
          textY=textY+heights[k]
        end
      elseif (b.cost and #b.cost>0) or (b.damage and b.damage~='') then
        -- Attack rows: cost pips at the left, name, printed damage at the right.
        local label=b.label;b.displayLabel=' '
        Button.draw(b,active and not b.disabled,pressed,self.focus==i,rw)
        b.displayLabel=nil;b.label=label
        local pipW=0
        if b.cost and #b.cost>0 then pipW=Energy.row(b.cost,b.x+8,b.y+b.h/2,8,3,b.disabled and 0.5 or 1,"left")+8 end
        local dmgW=(b.damage and b.damage~='') and Dyna.measure(b.damage,0.42)+8 or 0
        if dmgW>0 then Dyna.static(b.damage,0.42,b.x+b.w-6-dmgW,b.y,dmgW,b.h,T.white,{align='right',roomWidth=rw}) end
        Dyna.static(label,0.38,b.x+8+pipW,b.y,b.w-16-pipW-dmgW,b.h,T.white,{align='left',fit=true,roomWidth=rw})
      else
        Button.draw(b,active and not b.disabled,pressed,self.focus==i,rw)
      end
      if b.selected then g.setLineWidth(1.5);Button.outline(b.x-2,b.y-2,b.w+4,b.h+4,T.white,1.2) end
    end
  end
  self.tooltip:draw(self.boardW,self.boardH,rw)
  -- Hover popup; over an edit-mode tray it draws after the tray's backdrop.
  local tray=self:editTray()
  local function hoverPopup()
    local hover=self:hoverPopup()
    if hover.scale==1 then self.popupBox.draw(hover.x,hover.y)
    else
      g.push();g.translate(hover.x,hover.y);g.scale(hover.scale);g.translate(-hover.x,-hover.y)
      self.popupBox.draw(hover.x,hover.y)
      g.pop()
    end
  end
  if self.popup and self.popupBox and (not self.overlay or self.peek) then hoverPopup() end
  if self.away then
    local s=self:awayScale()
    if s==1 then
      self.away.title:draw(L.banner.x,L.banner.y-22,rw)
      self.away.detail:draw(L.banner.x,L.banner.y+22,rw)
    else
      for _,line in ipairs({{self.away.title,-22},{self.away.detail,22}}) do
        local y=L.banner.y+line[2]*s
        g.push();g.translate(L.banner.x,y);g.scale(s);line[1]:draw(0,0,rw,nil,L.banner.x);g.pop()
      end
    end
  end
  self.fx:draw(rw)
  if self.overlay then
    if not self.peek then
      if tray then self:drawEditBackdrop() else Modal.backdrop(self.boardW,self.boardH) end
      self.overlay:draw(shaders)
    end
    if self.overlay:hasPeek() then self.overlay:drawPeek() end
  end
  if tray and self.popup and self.popupBox then hoverPopup() end
  self:drawEditDrag(shaders,rw)
  g.pop()
end
return Simulator
