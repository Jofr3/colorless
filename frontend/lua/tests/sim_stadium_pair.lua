-- A Legendary Stadium's two cards sit side by side on the Stadium slot, clear of the cards beside
-- it with a small gap, on the desktop table (edit mode included) and upright, inside a well that
-- grows to hold both and keeps clear of the wells beside it; a Stadium of one card stays centred.
package.path='frontend/lua/?.lua;'..package.path
love={graphics=setmetatable({},{__index=function() return function() end end})}
local D=require('ui.card_dimensions')
local Layout=require('ui.sim_layout')
local function check(ok,message) if not ok then error(message,2) end end
local function edges(zone,x) local w=D.W*zone.scale;return x-w/2,x+w/2 end
local function overlapsY(a,b) return math.abs(a.y-b.y)<D.H*(a.scale+b.scale)/2 end
local tables={portrait=Layout.portrait()}
for _,size in ipairs({{1024,768},{1280,720},{1600,900},{2560,1600}}) do
  tables['desktop '..size[1]]=Layout.desktop(size[1],size[2])
  tables['edit '..size[1]]=Layout.desktop(size[1],size[2],true)
end
for name,L in pairs(tables) do
  local z=L.zones.stadium
  check(Layout.stadium(z,1,0)==z.x,name..': a lone Stadium sits on the slot')
  local a,b=Layout.stadium(z,2,0),Layout.stadium(z,2,1)
  check(a<z.x and b>z.x,name..': the two halves sit either side of the slot')
  local left=edges(z,a)
  local _,right=edges(z,b)
  check(left>=0 and left>=L.table.x,name..': the pair stays on the table')
  for key,other in pairs(L.zones) do
    if key~='stadium' and not other.hidden and other.scale and other.x and overlapsY(z,other) and not other.cols and not other.slots and not other.span and key~='playmat' then
      local ol,or_=edges(other,other.x)
      check(right<=ol or left>=or_,name..': the pair keeps clear of '..key)
    end
  end
  check(Layout.stadiumWell(z,1)==z.well,name..': one card keeps the slot\'s well')
  local w=Layout.stadiumWell(z,2)
  check(w.x<left and w.x+w.w>right and w.y==z.well.y and w.h==z.well.h,name..': the well holds both halves')
  check(b-a>D.W*z.scale,name..': a gap between the halves')
  for key,other in pairs(L.zones) do
    local o=other.well
    if key~='stadium' and key~='playmat' and o and not other.hidden and not other.tiny and o.y<w.y+w.h and w.y<o.y+o.h then
      check(w.x+w.w<=o.x or w.x>=o.x+o.w,name..': the well keeps clear of '..key)
    end
  end
end
local desk=tables['desktop 1600'].zones.stadium
check(math.abs(Layout.stadium(desk,2,1)-Layout.stadium(desk,2,0)-D.W*desk.scale-desk.gap)<1e-9,'desktop: the halves sit a small gap apart')
print('sim_stadium_pair ok')
