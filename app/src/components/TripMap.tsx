import { NativeModules, StyleSheet, TurboModuleRegistry, View } from 'react-native';

import { Colors, Radius } from '@/constants/theme';

export type MapPin = { id: string; lat: number; lon: number; label: string; title: string; color: string };

/**
 * Whether this build has the WebView native code. Expo Go does; a development build made
 * before react-native-webview was added doesn't, and then the screen keeps its plot.
 */
export const interactiveMapAvailable: boolean = (() => {
  try {
    return !!(TurboModuleRegistry.get('RNCWebViewModule') ?? NativeModules.RNCWebViewModule ?? NativeModules.RNCWebView);
  } catch {
    return false;
  }
})();

const esc = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');

function html(pins: MapPin[], center: { lat: number; lon: number }) {
  return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link href="https://unpkg.com/maplibre-gl@5/dist/maplibre-gl.css" rel="stylesheet">
<script src="https://unpkg.com/maplibre-gl@5/dist/maplibre-gl.js"></script>
<style>
html,body,#map{margin:0;height:100%;background:${Colors.passBlue}}
.pin{width:28px;height:28px;border-radius:14px;border:2px solid #fff;color:#fff;font:700 13px -apple-system,Roboto,sans-serif;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 4px rgba(0,0,0,.3)}
.maplibregl-popup-content{font:500 14px -apple-system,Roboto,sans-serif;color:${Colors.inkNavy}}
#err{display:none;position:absolute;inset:0;align-items:center;justify-content:center;color:#fff;font:500 14px sans-serif;text-align:center;padding:20px}
</style></head><body><div id="map"></div><div id="err">The map couldn't load. Check your connection.</div>
<script>
var pins=${esc(pins)};var c=${esc(center)};
try{
var map=new maplibregl.Map({container:'map',style:'https://tiles.openfreemap.org/styles/liberty',center:[c.lon,c.lat],zoom:12,attributionControl:{compact:true}});
map.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-right');
var b=new maplibregl.LngLatBounds();b.extend([c.lon,c.lat]);
pins.forEach(function(p){var el=document.createElement('div');el.className='pin';el.style.background=p.color;el.textContent=p.label;
new maplibregl.Marker({element:el}).setLngLat([p.lon,p.lat]).setPopup(new maplibregl.Popup({offset:16}).setText(p.title)).addTo(map);b.extend([p.lon,p.lat]);});
if(pins.length)map.fitBounds(b,{padding:40,maxZoom:15,duration:0});
}catch(e){document.getElementById('err').style.display='flex';}
</script></body></html>`;
}

/** Interactive MapLibre map with OpenFreeMap tiles; MapLibre draws the attribution. */
export function TripMap({ pins, center, height }: { pins: MapPin[]; center: { lat: number; lon: number }; height: number }) {
  // Loaded only when the native code exists, so older builds don't crash.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { WebView } = require('react-native-webview') as typeof import('react-native-webview');
  return (
    <View style={[s.wrap, { height }]} accessibilityLabel={`Map with ${pins.length} activities`}>
      <WebView
        originWhitelist={['*']}
        source={{ html: html(pins, center) }}
        style={{ backgroundColor: Colors.passBlue }}
        scrollEnabled={false}
        setSupportMultipleWindows={false}
      />
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { borderRadius: Radius.lg, overflow: 'hidden', backgroundColor: Colors.passBlue },
});
