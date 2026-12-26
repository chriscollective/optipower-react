// 付款狀態提示：確認中、付款失敗、已解鎖
import { useEffect, useRef } from 'react';
import { Alert } from '../ui/Alert';

function getContent({ status, errorMessage, expiresAt, orderNo }) {
  if (status === 'verifying') {
    return { variant: 'info', title: '正在確認付款結果', message: '請稍候，不要關閉這個頁面。' };
  }
  if (status === 'failed') {
    return { variant: 'error', title: '尚未解鎖', message: errorMessage };
  }
  const date = new Date(expiresAt).toLocaleDateString('zh-TW');
  return {
    variant: 'success',
    title: '已為您解鎖完整結果，感謝您的支持',
    message: `${date} 前可不限次數重新試算。${
      orderNo ? '請將目前網址加入書籤，換手機或電腦時也能開啟。' : ''
    }`,
  };
}

export function UnlockNotice({ status, errorMessage, expiresAt, orderNo }) {
  const noticeRef = useRef(null);

  // 付款後回到本站會停在頁首，捲到結果開頭
  useEffect(() => {
    if (status !== 'idle') noticeRef.current?.scrollIntoView({ block: 'start' });
  }, [status]);

  const { variant, title, message } = getContent({ status, errorMessage, expiresAt, orderNo });

  return (
    <div ref={noticeRef} className="mb-6 scroll-mt-48" role="status">
      <Alert variant={variant} title={title}>
        <p>{message}</p>
        {orderNo && <p>訂單編號：{orderNo}</p>}
      </Alert>
    </div>
  );
}

export default UnlockNotice;
