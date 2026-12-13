// Offline replies are written as dialogue. Never echo a model prompt, a fact
// from the save, or an internal description of a quest back to the player.
const voices={
  arthur:{
    intro:"阿瑟·默瑟。这塔里凡是能转的东西，都归我修。",
    hello:"进来吧，地上有油，当心滑。",
    again:"咱们见过？我一天到晚在这儿，来来往往的人可不少。",
    fallback:["我对钟比对人熟。你要问的是机芯，还是底下那道门？","这事儿我说不准。你瞧见什么了？"]
  },
  beatrice:{
    intro:"我叫贝娅特丽斯。礼拜堂每天那六声钟，是我敲的。",
    hello:"嘘……等这声过去。好了，你说。",
    again:"你也梦见过第七声？我醒来时手还攥得紧紧的。",
    fallback:["你站到我这边来。隔着钟说话，我听不清。","你问的是楼上那枚锤吗？"]
  },
  conrad:{
    intro:"康拉德。白天开船，晚上看灯。怎么，赶船？",
    hello:"来，搭把手，把那头绳子递给我。",
    again:"这地方的潮一天一个样。昨天的水线可作不得准。",
    fallback:["要问船期、看潮、调灯，你找我。别的我可说不上来。","风大，刚才那句再说一遍？"]
  },
  dorothea:{
    intro:"多萝西娅。门口那块旅店招牌上写着我家的姓，维尔。",
    hello:"哎，来啦。坐会儿？",
    again:"又见面了？昨晚替你开门的可不就是我嘛。",
    fallback:["这我还真不知道。你是在楼上看见什么了？","你等等，我把手擦一擦。刚才说到哪儿了？"]
  },
  elias:{
    intro:"埃利亚斯，开照相馆的。拍照还是洗底片？",
    hello:"进来，麻烦顺手把门带上。",
    again:"同一个地方，照两回也不见得一样。光差一点，洗出来就全变了。",
    fallback:["你得让我看看照片。光靠说，我怕认错人。","这事我帮不上忙。要不说说那张底片？"]
  },
  florence:{
    intro:"弗洛伦斯·雷恩。镇上这些旧档都归我保管。",
    hello:"您好。请把包放在桌子旁边，别压着纸。",
    again:"我这儿有昨天的借阅簿。你记得查过哪一册吗？",
    fallback:["我得先知道从哪一栏查起。人名，还是工具型号？","没印象。你还记得原文里哪几个字？"]
  },
  ada:{
    intro:"艾达。艾达·罗文。让我再念一遍。",
    hello:"你能听见我？",
    again:"我好像一直在等你推开这扇门。",
    fallback:["你坐近一点吧。在这儿，我很容易把刚听见的话忘掉。","能再给我看看你带来的东西吗？"]
  }
};

export function residentReply(npc,world,message){
  const id=npc.id==='hidden_figure'?'ada':npc.id,voice=voices[id];
  if(!voice)return null;
  const m=message.trim(),r=world.repairs||{},known=npc.localCues||{};
  const last=world.recent_dialogue?.at(-1)?.reply;
  const has=re=>re.test(m);
  if(has(/谢谢|多谢|回头见|再见|拜拜|thanks|bye/i)){
    return ({dorothea:"回来晚了记得轻点儿关门。",conrad:"慢走，看着脚下。",beatrice:"轻点儿，别碰到绳子。",arthur:"行，我接着干活了。",elias:"记着，底片怕光。",florence:"走前把椅子推回去，谢谢。",ada:"你还会来吧？"})[id];
  }
  if(has(/^(你好|在吗|您好|早啊|早上好|嗨|哈[啰喽]|hi|hello)[呀啊吗！!？?。.~～ ]*$/i)){
    if(last===voice.hello)return "嗯，我在听。";
    return voice.hello;
  }
  if(has(/你是谁|怎么称呼|你叫什么|你的名字|你是做什么|你平常做什么|你是干什么|who are you/i)){
    if(id==='ada'&&!known.name)return "我记得有人这样问过我。可我一开口，名字就忘了。";
    return voice.intro;
  }
  if(has(/上一轮|昨天见过|又见面|循环|重置|时光倒流|时间倒流/))return voice.again;
  switch(id){
    case 'dorothea':
      if(has(/早餐|吃的|面包|咖啡/))return "面包在炉边，咖啡自己倒。杯子烫，端把儿。";
      if(has(/委托|修理单|维修单/))return "上楼，最里头的八号房。桌上有三张纸。";
      if(has(/扳手|工具/))return "就在登记簿右手边。那把带缺口的。";
      if(has(/七号|7号|钥匙|登记|空墙|编号|房门|那扇门|房牌|铜牌|六号|6号/)){
        if(known.key)return "钥匙已经给你了。它现在能开哪扇门，我也说不上来。六号跟八号之间，分明是堵墙。";
        if(known.ledger)return "我记得每间房换过几回床单。偏偏缺的这一行，怎么也想不起来。你见过一块刻着七的铜牌吗？";
        return "楼上六号过去就是八号，中间只有一堵墙。不信你瞧瞧柜台上那本登记簿。";
      }
      if(has(/八号|8号|我住|楼上/))return "顺着楼梯上去，一直往右走，最后一间。";
      if(has(/艾达|罗文|ada/i))return "这名字……我怕记岔了。你翻翻登记簿，好吗？";
      break;
    case 'arthur':
      if(has(/地下|楼梯|门/))return Object.values(r).filter(Boolean).length===3?"顺着右手边的楼梯下去吧，门开了。":"三座钟共用一道门闩。剩一座没修好，门就打不开。";
      if(has(/扳手|停钟|制动/))return known.stopped?"主钟停着呢。西边的配重升起来了。":"旅店有把扳手，柄上缺个角。让档案馆查查，这型号能不能用在地下室。";
      if(has(/音叉/))return "好像滚到维修舱左边去了。你找找看。";
      if(has(/滚筒|A\.?R|记录|七次|签名/i))return r.master?"机芯右边那个小控制台，纸带就夹在里面。":"齿轮不走，纸带出不来。先对好红线。";
      if(has(/怎么修|主钟|红线|齿轮|工作/))return r.master?"齿轮对齐了。再检查一下右边的控制台吧。":"先看槽的大小。装好以后，再把三道红线都转到十二点。";
      break;
    case 'beatrice':
      if(has(/第四|少一|擒纵|销|怎么修|工作/))return r.chapel?"你听，第四声回来了。":"第四拍只听见木头响。那枚黄铜销多半滚进长椅底下了。";
      if(has(/记录|A\.?R|楼梯|屋顶/i))return "上钟楼，右边那张桌子。安装的人留下过一本簿子。";
      if(has(/第七|七声|七锤|音叉|钟绳/))return known.bell?"我答应过了。等信号一来，我就拉绳。":"平常只响六声。第七锤在楼上，跟底下这六枚是分开的。";
      break;
    case 'conrad':
      if(has(/船票|开船|发船|返程|渡船/))return "礼拜天，早上六点。船一靠岸你就上来。";
      if(has(/洞|退潮|最低潮|手电/))return r.tide?"灯塔脚下，凌晨两点到三点。进洞得带手电。":"先把潮汐盘调准。算错一刻钟，洞口就淹了。";
      if(has(/灯|镜片|副光|航道|屋顶/))return known.studio?"看旅店屋顶。副光拐了个弯，已经照到西墙了。":known.square?"顺着礼拜堂屋顶看，副光落在广场上。":"主灯照着航道，动不得。要分出另一束光，得找块双槽镜，再拿安装图来。";
      if(has(/水线|潮汐|怎么修|系船|工作/))return "从左往右看三根桩。水印有高有低，照着调那三个环。";
      break;
    case 'elias':
      if(has(/暗房|门|西墙|配重/))return known.raised?"配重升上去了。你看那片银盐，见光就会变色。":"西墙那片白的是银盐，见光会变色，可惜配重把那边挡严了。";
      if(has(/底片|胶片|显影|照片|重影|反射|肖像/))return known.photo?"翻过来。右下角还有两个小字母，带去档案馆问问。":"先看重影，再拉反差，湖面反光最后处理。顺序颠倒了，人脸也会洗掉。";
      break;
    case 'florence':
      if(has(/镜片|索引|鉴定|扳手|工具|音叉/))return "摆在索引卡旁边，一次一件。刻字朝上。";
      if(has(/曝光|反射器|白光|屋顶/))return "旧目录里有个词叫“回返曝光”。你要找的屋顶图就跟它收在一起。";
      if(has(/名字|A\.?R|签名|记录|照片|艾达|罗文/i))return known.identity?"第七行，艾达·罗文。你翻到有校准记录那页就能看见。":"我得看主钟塔和礼拜堂的两份签名。要查全名，再带张照片来。";
      break;
    case 'ada':
      if(has(/房间|钥匙|旅店/))return known.room?"七号房。窗子朝湖。":"记不清了……那把钥匙能让我摸摸吗？";
      if(has(/照片|肖像|面孔/))return known.face?"站在钟前的那个人是我。":"把照片拿近一点，我还看不清。";
      if(has(/职责|工作|第七|校准/))return known.duty?"我是中央校准员。等所有人签完字，我签在最后。":"我记得要等一声钟响。再往后，就想不起来了。";
      break;
  }
  return last===voice.fallback[0]?voice.fallback[1]:voice.fallback[0];
}
