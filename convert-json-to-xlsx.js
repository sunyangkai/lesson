const fs = require('fs');
const xlsx = require('xlsx');

// 输入和输出文件路径
const inputFile = './output/2025匹配结果.json';
const outputFile = './output/2025匹配结果.xlsx';

try {
    // 读取JSON文件
    const jsonData = JSON.parse(fs.readFileSync(inputFile, 'utf8'));
    
    // 将JSON数据转换为Excel工作表
    const worksheet = xlsx.utils.json_to_sheet(jsonData);
    
    // 创建Excel工作簿
    const workbook = xlsx.utils.book_new();
    
    // 将工作表添加到工作簿
    xlsx.utils.book_append_sheet(workbook, worksheet, '匹配结果');
    
    // 写入Excel文件
    xlsx.writeFile(workbook, outputFile);
    
    console.log('JSON转换为XLSX成功！');
    console.log(`输入文件: ${inputFile}`);
    console.log(`输出文件: ${outputFile}`);
} catch (error) {
    console.error('转换失败:', error);
}