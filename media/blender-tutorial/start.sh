export DISPLAY=:99 XCURSOR_THEME=DMZ-White XCURSOR_SIZE=32
pkill -f "blender --factory" ; sleep 1
cd "$(dirname "$0")"
(blender --factory-startup --python-expr "import bpy; p=bpy.context.preferences; p.view.ui_scale=1.1" >bl.log 2>&1 &)
sleep 12; xdotool mousemove 960 540; xdotool key Escape; sleep 1
