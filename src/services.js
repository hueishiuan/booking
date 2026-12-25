export const SERVICES = {
  '牛角經絡調理': [
    { id: 's1', name: '臉部 ( 頭+肩頸+臉 )', duration: 60, price: 1500 },
    { id: 's2', name: '背部 ( 頭+肩頸+背和腰 )', duration: 60, price: 1500 },
  ],
  '希塔療癒-深度挖掘': [
    { id: 'c1', name: '針對事件做完整深度療癒', duration: 60, price: 600 },
    { id: 'c2', name: '緊急救援！ＯＫ繃式療癒', duration: 30, price: 300 },
  ],
  '精油抓周': [
    { id: 'p1', name: '抓周+解讀', duration: 20, price: 300 },
  ],
}

export const formatPrice = (price) => `$${price.toLocaleString('en-US')}`
