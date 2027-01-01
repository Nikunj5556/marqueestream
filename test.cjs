const assert=require('node:assert/strict')
const {build,find,detect}=require('./catalog.cjs')
for(const [file,s,e] of [['S1E1.mp4',1,1],['season 1_episode_1.mp4',1,1],['episode_1.mp4',1,1],['Show.S02.E010.1080p.mkv.mp4',2,10],['Season_3/EP 08.mp4',3,8],['S04/01 Pilot.mp4',4,1],['Show 2x06.webm',2,6],['Season 2/part_5.mp4',2,5]]){
 const r=detect(file);assert.deepEqual([r.s,r.e],[s,e],file)
}
const titles=build(['Film.mp4','Show Name/S1E10.mp4','Show Name/S1E2.mp4','Show Name/S2/Ep 1.mp4','Show Name/cover.jpg','Show Name/notes.txt'].map(key=>({key:'Movies/'+key,date:'2027'})))
assert.equal(titles.length,2)
assert.equal(find(titles,'Film').series,false)
assert.equal(find(titles,'show_name').image,'Movies/Show Name/cover.jpg')
assert.deepEqual(find(titles,'show_name').items.map(i=>i.e),[2,10,1])
assert.equal(find(titles,'missing'),undefined)
console.log('Parser, artwork, ordering and lookup passed.')
