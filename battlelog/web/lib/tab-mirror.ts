// Local-only display stream ownership. No recording, upload or peer connection.
export function createTabMirror(request:()=>Promise<MediaStream>,changed:(stream:MediaStream|null)=>void){
  let stream:MediaStream|null=null,revision=0,destroyed=false;
  const release=(value:MediaStream|null)=>value?.getTracks().forEach(track=>track.stop());
  function stop(){revision++;release(stream);stream=null;if(!destroyed)changed(null);}
  return {
    async start(){
      const turn=++revision;const next=await request();
      if(destroyed||turn!==revision){release(next);return false;}
      const video=next.getVideoTracks()[0];
      if(!video||video.getSettings().displaySurface!=='browser'){release(next);throw new Error('Choose the Battlelog browser tab, rather than a screen or application window.');}
      for(const track of next.getAudioTracks())track.stop();
      release(stream);stream=next;
      video.addEventListener('ended',()=>{if(stream===next)stop();},{once:true});
      changed(next);return true;
    },
    stop,
    dispose(){destroyed=true;stop();},
  };
}
